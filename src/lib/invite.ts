/**
 * Client-safe invite helpers. No Prisma / auth imports so both server actions
 * and client components can use them.
 */

export const INVITE_DAYS = 7;

export const INVITE_ROLES = [
  "REGION_ADMIN",
  "DISTRICT_ADMIN",
  "CIRCUIT_ADMIN",
  "SCHOOL_ADMIN",
  "TEACHER",
] as const;

export type InviteRole = (typeof INVITE_ROLES)[number];

/** The next level a role is allowed to invite — strictly below them. */
export const NEXT_INVITE_ROLE: Record<string, InviteRole | undefined> = {
  SUPER_ADMIN: "REGION_ADMIN",
  REGION_ADMIN: "DISTRICT_ADMIN",
  DISTRICT_ADMIN: "CIRCUIT_ADMIN",
  CIRCUIT_ADMIN: "SCHOOL_ADMIN",
  SCHOOL_ADMIN: "TEACHER",
};

export const INVITE_SLUG: Record<InviteRole, string> = {
  REGION_ADMIN: "region",
  DISTRICT_ADMIN: "district",
  CIRCUIT_ADMIN: "circuit",
  SCHOOL_ADMIN: "school",
  TEACHER: "teacher",
};

export const ROLE_FROM_SLUG: Record<string, InviteRole | undefined> = {
  region: "REGION_ADMIN",
  district: "DISTRICT_ADMIN",
  circuit: "CIRCUIT_ADMIN",
  school: "SCHOOL_ADMIN",
  teacher: "TEACHER",
};

export const INVITE_LABEL: Record<InviteRole, string> = {
  REGION_ADMIN: "Region Admin",
  DISTRICT_ADMIN: "District Admin",
  CIRCUIT_ADMIN: "Circuit Admin",
  SCHOOL_ADMIN: "School Admin / Headteacher",
  TEACHER: "Teacher",
};

export const INVITE_EMOJI: Record<InviteRole, string> = {
  REGION_ADMIN: "🌍",
  DISTRICT_ADMIN: "🏙️",
  CIRCUIT_ADMIN: "🧭",
  SCHOOL_ADMIN: "🏫",
  TEACHER: "👩‍🏫",
};

export const INVITE_STATUS_LABEL: Record<string, string> = {
  PENDING: "⏳ Pending",
  ACCEPTED: "✅ Accepted",
  DEACTIVATED: "⛔ Deactivated",
  EXPIRED: "⌛ Expired",
};

export type InviteResult =
  | { ok: true; token: string; url: string; email: string | null }
  | { ok: false; error: string };

export type JoinResult =
  | { ok: true; email: string }
  | { ok: false; error: string };

export function invitePath(role: InviteRole | string, token: string): string {
  const slug = INVITE_SLUG[role as InviteRole] ?? "region";
  return `/join/${slug}/${token}`;
}

export function inviteUrl(role: InviteRole | string, token: string): string {
  const base = (
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXTAUTH_URL ??
    "http://localhost:3000"
  ).replace(/\/$/, "");
  return `${base}${invitePath(role, token)}`;
}

/** Time-based statuses are derived so old links show as Expired automatically. */
export function effectiveStatus(
  status: string,
  expiresAt: Date | string,
  now: Date = new Date()
): string {
  if (status === "ACCEPTED") return "ACCEPTED";
  if (status === "DEACTIVATED") return "DEACTIVATED";
  if (new Date(expiresAt).getTime() <= now.getTime()) return "EXPIRED";
  return "PENDING";
}

export function daysLeft(expiresAt: Date | string, now: Date = new Date()): number {
  const ms = new Date(expiresAt).getTime() - now.getTime();
  return Math.max(0, Math.ceil(ms / 86_400_000));
}
