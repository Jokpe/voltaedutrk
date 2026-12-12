"use server";

import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { canManage } from "@/lib/roles";
import { getOptionalScope, userWhere } from "@/lib/scope";
import { getAreaSuspension } from "@/lib/suspension";
import { emailConfigured, sendEmail } from "@/lib/email";
import {
  RESET_ATTEMPTS_PER_TOKEN,
  RESET_REQUESTS_PER_IP,
  RESET_REQUESTS_PER_USER,
  consumeThrottle,
  createResetToken,
  findUsableResetToken,
  hashResetToken,
  looksLikeResetToken,
  resetEmail,
  resetUrl,
} from "@/lib/password-reset";

const GENERIC_MESSAGE =
  "If an account exists for that address, a one-time reset link has been sent. " +
  "The link expires after 45 minutes. If it does not arrive, ask your school administrator to create one for you.";

const EMAIL_NOT_CONFIGURED_MESSAGE =
  "Email reset is not switched on for this installation yet. " +
  "Ask your school administrator or GES office to create a one-time reset link for you from the People page.";

function field(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function validEmail(value: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);
}

/** Never store a raw IP address; the throttle key only needs a stable fingerprint. */
async function clientIpHash(): Promise<string | null> {
  const requestHeaders = await headers();
  const raw =
    requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    requestHeaders.get("x-real-ip")?.trim() ||
    "";
  if (!raw) return null;
  return createHash("sha256").update(raw, "utf8").digest("hex").slice(0, 40);
}

async function originFromHeaders(): Promise<string | null> {
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");
  return origin && /^https?:\/\//i.test(origin) ? origin : null;
}

async function logAudit(
  action: string,
  summary: string,
  actor?: { id: string; name: string }
) {
  await prisma.auditLog.create({
    data: {
      actorId: actor?.id ?? null,
      actorName: actor?.name ?? "Password reset",
      action,
      summary,
    },
  });
}

export type RequestResetResult = {
  ok: boolean;
  message: string;
  delivered: boolean;
  emailConfigured: boolean;
};

/**
 * Public, self-service reset request. The response is intentionally identical
 * for real and unknown addresses so the endpoint cannot be used to discover
 * who has an account.
 */
export async function requestPasswordReset(formData: FormData): Promise<RequestResetResult> {
  const email = field(formData, "email").toLowerCase();
  const emailReady = emailConfigured();

  if (!email || !validEmail(email)) {
    return {
      ok: false,
      message: "Enter the email address your school gave you.",
      delivered: false,
      emailConfigured: emailReady,
    };
  }

  if (!emailReady) {
    return {
      ok: true,
      message: EMAIL_NOT_CONFIGURED_MESSAGE,
      delivered: false,
      emailConfigured: false,
    };
  }

  const ipHash = await clientIpHash();
  if (ipHash) {
    const ipAllowed = await consumeThrottle(`reset:ip:${ipHash}`, RESET_REQUESTS_PER_IP);
    if (!ipAllowed) {
      return { ok: true, message: GENERIC_MESSAGE, delivered: false, emailConfigured: true };
    }
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, active: true },
  });

  if (!user || !user.active) {
    return { ok: true, message: GENERIC_MESSAGE, delivered: false, emailConfigured: true };
  }

  if (await getAreaSuspension(user.id)) {
    return { ok: true, message: GENERIC_MESSAGE, delivered: false, emailConfigured: true };
  }

  const userAllowed = await consumeThrottle(
    `reset:user:${user.id}`,
    RESET_REQUESTS_PER_USER
  );
  if (!userAllowed) {
    return { ok: true, message: GENERIC_MESSAGE, delivered: false, emailConfigured: true };
  }

  const { token, tokenHash, expiresAt } = createResetToken();
  const link = resetUrl(token, await originFromHeaders());

  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
    prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } }),
  ]);

  const mail = resetEmail(user.name, link);
  const delivered = await sendEmail({ to: user.email, ...mail });

  if (!delivered) {
    await prisma.passwordResetToken.deleteMany({ where: { tokenHash } });
    await logAudit(
      "PASSWORD_RESET_EMAIL_FAILED",
      `A reset email to ${user.email} could not be delivered.`
    );
    return { ok: true, message: GENERIC_MESSAGE, delivered: false, emailConfigured: true };
  }

  await logAudit(
    "PASSWORD_RESET_REQUESTED",
    `A one-time reset link was emailed to ${user.email} (${user.name}).`
  );
  return { ok: true, message: GENERIC_MESSAGE, delivered: true, emailConfigured: true };
}

export type ResetPasswordResult =
  | { ok: true }
  | { ok: false; error: string };

/** Consumes a one-time link and replaces the password. */
export async function resetPassword(formData: FormData): Promise<ResetPasswordResult> {
  const token = field(formData, "token");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (!looksLikeResetToken(token)) {
    return { ok: false, error: "That reset link is not valid. Ask for a new one." };
  }
  if (password.length < 8) {
    return { ok: false, error: "Choose a password with at least 8 characters." };
  }
  if (password.length > 128) {
    return { ok: false, error: "That password is too long. Use 128 characters or fewer." };
  }
  if (password !== confirm) {
    return { ok: false, error: "The two passwords do not match." };
  }

  const tokenHash = hashResetToken(token);
  const attemptsAllowed = await consumeThrottle(
    `reset:token:${tokenHash}`,
    RESET_ATTEMPTS_PER_TOKEN
  );
  if (!attemptsAllowed) {
    return { ok: false, error: "Too many attempts. Ask for a fresh reset link." };
  }

  const record = await findUsableResetToken(token);
  if (!record) {
    return { ok: false, error: "That reset link is invalid, already used, or has expired." };
  }
  if (await getAreaSuspension(record.user.id)) {
    return { ok: false, error: "This account's area is paused. Contact your GES office." };
  }

  const passwordHash = await bcrypt.hash(password, 12);

  try {
    await prisma.$transaction(async (tx) => {
      const consumed = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (consumed.count !== 1) {
        throw new Error("That reset link has already been used.");
      }

      await tx.user.update({
        where: { id: record.user.id },
        data: {
          passwordHash,
          sessionVersion: { increment: 1 },
        },
      });

      // A password change also retires any other unused links for this person.
      await tx.passwordResetToken.deleteMany({
        where: { userId: record.user.id, usedAt: null },
      });

      await tx.auditLog.create({
        data: {
          actorId: record.user.id,
          actorName: record.user.name,
          action: "PASSWORD_RESET_COMPLETED",
          summary: `Password reset completed for ${record.user.email}. All older sessions were signed out.`,
        },
      });
    });
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "The password could not be changed.",
    };
  }

  return { ok: true };
}

export type AdminResetResult =
  | { ok: true; url: string; expiresAt: string; email: string; name: string }
  | { ok: false; error: string };

/**
 * Admin-assisted reset: the person above the user generates a one-time link and
 * hands it over privately. The admin never sees or chooses the final password.
 */
export async function createResetLink(formData: FormData): Promise<AdminResetResult> {
  const scope = await getOptionalScope();
  if (!scope) return { ok: false, error: "Please sign in again." };
  if (await getAreaSuspension(scope.id)) {
    return { ok: false, error: "Your area is paused. Contact the Super Admin." };
  }

  const userId = field(formData, "userId");
  if (!userId) return { ok: false, error: "Choose a person first." };

  // userWhere() is the same tenancy gate as the People page, so an id from
  // another region / district / circuit / school simply does not resolve.
  const target = await prisma.user.findFirst({
    where: { id: userId, ...userWhere(scope) },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      regionId: true,
      districtId: true,
      circuitId: true,
      schoolId: true,
    },
  });

  if (!target) return { ok: false, error: "That person is outside your area." };
  if (!canManage(scope.role, target.role)) {
    return { ok: false, error: "You can only reset people below your own level." };
  }
  if (!target.active) {
    return { ok: false, error: "That account is suspended. Reinstate it first." };
  }

  const { token, tokenHash, expiresAt } = createResetToken();
  const link = resetUrl(token, await originFromHeaders());

  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: target.id, usedAt: null } }),
    prisma.passwordResetToken.create({
      data: { userId: target.id, tokenHash, expiresAt, createdById: scope.id },
    }),
  ]);

  await logAudit(
    "PASSWORD_RESET_LINK_CREATED",
    `A one-time reset link was created for ${target.email} (${target.name}).`,
    { id: scope.id, name: scope.name }
  );

  return {
    ok: true,
    url: link,
    expiresAt: expiresAt.toISOString(),
    email: target.email,
    name: target.name,
  };
}
