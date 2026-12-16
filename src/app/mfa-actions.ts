"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Role } from "@prisma/client";
import { assertRoles } from "@/lib/guards";
import { logWarn } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { canManage, ADMIN_ROLES } from "@/lib/roles";
import { getOptionalScope, userWhere } from "@/lib/scope";
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateTotpSecret,
  mfaUri,
  verifyTotp,
} from "@/lib/totp";

type SetupResult =
  | { ok: true; secret: string; uri: string }
  | { ok: false; error: string };

type SimpleResult = { ok: true } | { ok: false; error: string };

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

/**
 * Stores an encrypted, NOT YET ENABLED secret. MFA only becomes active after
 * the person proves they can produce a code from their authenticator app.
 */
export async function beginMfaEnrollment(): Promise<SetupResult> {
  const scope = await getOptionalScope();
  if (!scope) return { ok: false, error: "Please sign in again." };

  const secret = generateTotpSecret();
  await prisma.user.update({
    where: { id: scope.id },
    data: { mfaSecret: encryptTotpSecret(secret), mfaEnabled: false, mfaEnrolledAt: null },
  });
  return { ok: true, secret, uri: mfaUri(scope.email ?? "", secret) };
}

export async function confirmMfaEnrollment(formData: FormData): Promise<SimpleResult> {
  const scope = await getOptionalScope();
  if (!scope) return { ok: false, error: "Please sign in again." };
  const code = text(formData, "code");
  if (!/^\d{6}$/.test(code)) return { ok: false, error: "Enter the 6-digit code from your app." };

  const user = await prisma.user.findUnique({
    where: { id: scope.id },
    select: { mfaSecret: true },
  });
  if (!user?.mfaSecret) return { ok: false, error: "Start MFA setup again first." };

  let valid = false;
  try {
    valid = verifyTotp(decryptTotpSecret(user.mfaSecret), code);
  } catch {
    valid = false;
  }
  if (!valid) return { ok: false, error: "That code did not work. Wait for the next one and try again." };

  await prisma.$transaction([
    prisma.user.update({
      where: { id: scope.id },
      data: { mfaEnabled: true, mfaEnrolledAt: new Date(), sessionVersion: { increment: 1 } },
    }),
    prisma.auditLog.create({
      data: {
        actorId: scope.id,
        actorName: scope.name,
        action: "MFA_ENABLED",
        summary: "Enabled app-based two-factor authentication.",
      },
    }),
  ]);
  revalidatePath("/mfa");
  revalidatePath("/profile");
  return { ok: true };
}

export async function disableMfa(formData: FormData): Promise<SimpleResult> {
  const scope = await getOptionalScope();
  if (!scope) return { ok: false, error: "Please sign in again." };
  const code = text(formData, "code");
  const password = text(formData, "password");

  const user = await prisma.user.findUnique({ where: { id: scope.id } });
  if (!user || !user.mfaEnabled) return { ok: false, error: "MFA is not enabled." };
  if (!password || !(await bcrypt.compare(password, user.passwordHash)))
    return { ok: false, error: "Your password did not match." };

  let valid = false;
  try {
    valid = verifyTotp(decryptTotpSecret(user.mfaSecret ?? ""), code);
  } catch {
    valid = false;
  }
  if (!valid) return { ok: false, error: "That authenticator code did not work." };

  await prisma.$transaction([
    prisma.user.update({
      where: { id: scope.id },
      data: { mfaEnabled: false, mfaSecret: null, mfaEnrolledAt: null, sessionVersion: { increment: 1 } },
    }),
    prisma.auditLog.create({
      data: {
        actorId: scope.id,
        actorName: scope.name,
        action: "MFA_DISABLED",
        summary: "Disabled app-based two-factor authentication.",
      },
    }),
  ]);
  revalidatePath("/mfa");
  return { ok: true };
}

/** Form-compatible wrapper: a thrown error reaches the route error boundary. */
export async function resetUserMfaForm(formData: FormData): Promise<void> {
  const result = await resetUserMfa(formData);
  if (!result.ok) throw new Error(result.error);
}

/** Administrator escape hatch for a lost phone; always audited. */
export async function resetUserMfa(formData: FormData): Promise<SimpleResult> {
  const scope = await getOptionalScope();
  if (!scope) return { ok: false, error: "Please sign in again." };
  assertRoles(scope, ADMIN_ROLES);

  const userId = z.string().min(1).parse(text(formData, "userId"));
  const target = await prisma.user.findFirst({
    where: { id: userId, ...userWhere(scope) },
    select: { id: true, name: true, role: true },
  });
  if (!target || !canManage(scope.role, target.role))
    return { ok: false, error: "That person is outside your authority." };

  await prisma.$transaction([
    prisma.user.update({
      where: { id: target.id },
      data: { mfaEnabled: false, mfaSecret: null, mfaEnrolledAt: null, sessionVersion: { increment: 1 } },
    }),
    prisma.auditLog.create({
      data: {
        actorId: scope.id,
        actorName: scope.name,
        action: "MFA_RESET",
        summary: `Reset two-factor authentication for ${target.name}.`,
      },
    }),
  ]);
  logWarn("mfa_admin_reset", { actorId: scope.id, targetId: target.id });
  revalidatePath("/manage/users");
  return { ok: true };
}
