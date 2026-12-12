import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

/** How long a reset link stays valid. Short enough to limit damage, long enough to be useful. */
export const RESET_TOKEN_TTL_MINUTES = 45;

/** Per-user request limit, so one inbox cannot be flooded. */
export const RESET_REQUESTS_PER_USER = 3;
/** Per-IP request limit, so one device cannot probe the whole school. */
export const RESET_REQUESTS_PER_IP = 10;
/** Repeated attempts on a single link before it is treated as a brute-force attempt. */
export const RESET_ATTEMPTS_PER_TOKEN = 8;

export const RESET_WINDOW_MS = 60 * 60 * 1000;

export function hashResetToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** 256 bits of randomness, URL-safe. The plain token is never written to the database. */
export function createResetToken(): { token: string; tokenHash: string; expiresAt: Date } {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashResetToken(token),
    expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000),
  };
}

export function looksLikeResetToken(value: string): boolean {
  return /^[A-Za-z0-9_-]{40,100}$/.test(value);
}

/**
 * Durable fixed-window counter. Returns true while the caller is within `limit`.
 * One row per key, so it works across restarts and multiple app instances.
 */
export async function consumeThrottle(
  key: string,
  limit: number,
  windowMs: number = RESET_WINDOW_MS
): Promise<boolean> {
  const now = new Date();
  const windowEnd = new Date(now.getTime() + windowMs);
  const bucket = await prisma.authThrottle.findUnique({ where: { key } });

  if (!bucket || bucket.windowEnd <= now) {
    await prisma.authThrottle.upsert({
      where: { key },
      create: { key, count: 1, windowEnd },
      update: { count: 1, windowEnd },
    });
    return true;
  }

  const updated = await prisma.authThrottle.update({
    where: { key },
    data: { count: { increment: 1 } },
  });
  return updated.count <= limit;
}

/** Normalises the configured public URL (no trailing slash). */
export function appBaseUrl(fallbackOrigin?: string | null): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXTAUTH_URL?.trim() ||
    fallbackOrigin?.trim() ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function resetUrl(token: string, fallbackOrigin?: string | null): string {
  return `${appBaseUrl(fallbackOrigin)}/reset-password/${token}`;
}

/** Loads a token and its user, returning null for unknown, used or expired links. */
export async function findUsableResetToken(token: string) {
  if (!looksLikeResetToken(token)) return null;
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashResetToken(token) },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          active: true,
          role: true,
          regionId: true,
          districtId: true,
          circuitId: true,
          schoolId: true,
        },
      },
    },
  });
  if (!record || record.usedAt || record.expiresAt <= new Date() || !record.user.active) return null;
  return record;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function resetEmail(name: string, url: string) {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(url);
  const subject = "Reset your Jokpe EduTrk password";
  const text = [
    `Hello ${name},`,
    "",
    "Someone (hopefully you) asked to reset the password for your Jokpe EduTrk account.",
    "Open this link to choose a new password:",
    "",
    url,
    "",
    `The link expires in ${RESET_TOKEN_TTL_MINUTES} minutes and can only be used once.`,
    "If you did not ask for this, you can ignore this message — your password has not changed.",
    "",
    "Jokpe EduTrk · Learn Together, Beyond Your School",
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#fffaf2;font-family:Nunito,Arial,sans-serif;color:#20244a">
    <div style="max-width:560px;margin:0 auto;background:#fff;border:4px solid #20244a;border-radius:28px;padding:28px;box-shadow:6px 6px 0 #20244a">
      <p style="margin:0 0 6px;font-size:13px;font-weight:900;letter-spacing:.14em;color:#7c5cff">JOKPE EDUTRK</p>
      <h1 style="margin:0 0 12px;font-size:26px">Reset your password</h1>
      <p style="font-size:16px;line-height:1.6">Hello ${safeName},</p>
      <p style="font-size:16px;line-height:1.6">Someone (hopefully you) asked to reset the password for your Jokpe EduTrk account.</p>
      <p style="margin:24px 0">
        <a href="${safeUrl}" style="display:inline-block;background:#7c5cff;color:#fff;text-decoration:none;font-weight:900;padding:14px 22px;border-radius:16px;border:3px solid #20244a">Choose a new password</a>
      </p>
      <p style="font-size:14px;line-height:1.6">This link expires in ${RESET_TOKEN_TTL_MINUTES} minutes and can only be used once.</p>
      <p style="font-size:14px;line-height:1.6">If you did not ask for this, ignore this message — your password has not changed.</p>
      <p style="margin-top:24px;font-size:12px;font-weight:800;color:#7c5cff">Jokpe EduTrk · Learn Together, Beyond Your School 🇬🇭</p>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}
