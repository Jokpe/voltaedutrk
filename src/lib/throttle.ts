import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";

/** Shared one-hour window for login and password-reset throttles. */
export const THROTTLE_WINDOW_MS = 60 * 60 * 1000;

export function hashThrottleKey(prefix: string, value: string): string {
  return `${prefix}:${createHash("sha256").update(value, "utf8").digest("hex").slice(0, 40)}`;
}

/**
 * Stable, privacy-preserving fingerprint of the caller. Never store raw IPs or
 * email addresses in the throttle table.
 */
export async function clientIpFingerprint(): Promise<string | null> {
  try {
    const requestHeaders = await headers();
    const raw =
      requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      requestHeaders.get("x-real-ip")?.trim() ||
      "";
    if (!raw) return null;
    return hashThrottleKey("ip", raw);
  } catch {
    return null;
  }
}

/** Non-mutating check, so only failed attempts consume quota. */
export async function throttleAllows(
  key: string,
  limit: number,
  windowMs: number = THROTTLE_WINDOW_MS
): Promise<boolean> {
  const bucket = await prisma.authThrottle.findUnique({ where: { key } });
  if (!bucket || bucket.windowEnd <= new Date()) return true;
  return bucket.count < limit;
}

/** Durable fixed-window counter shared by reset links and login attempts. */
export async function consumeThrottle(
  key: string,
  limit: number,
  windowMs: number = THROTTLE_WINDOW_MS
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

/** Clear a user's counter after a successful login. */
export async function resetThrottle(key: string): Promise<void> {
  await prisma.authThrottle.deleteMany({ where: { key } });
}

/** Housekeeping for the auth_throttles table; safe to call from a scheduler. */
export async function cleanupExpiredThrottles(): Promise<number> {
  const result = await prisma.authThrottle.deleteMany({
    where: { windowEnd: { lte: new Date() } },
  });
  return result.count;
}
