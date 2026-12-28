import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { Prisma, Role } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { getAreaSuspension } from "@/lib/suspension";
import { getSessionState, sessionIsCurrent } from "@/lib/session-state";
import type { SubscriptionSource } from "@/lib/billing/control";

export type Scope = {
  id: string;
  name: string;
  email: string;
  emoji: string;
  role: Role;
  regionId?: string | null;
  districtId?: string | null;
  circuitId?: string | null;
  schoolId?: string | null;
  classId?: string | null;
  classIds: string[];
  childIds: string[];
  sessionVersion: number;
  subscriptionActive: boolean;
  subscriptionEndsAt: string | null;
  subscriptionSource: SubscriptionSource;
};

export type GeoTarget = {
  regionId?: string | null;
  districtId?: string | null;
  circuitId?: string | null;
  schoolId?: string | null;
};

const NONE = "__none__";

/** Prefer live account state; the JWT is only proof of identity. */
function liveScope(id: string, state: NonNullable<Awaited<ReturnType<typeof getSessionState>>>): Scope {
  return {
    id,
    name: state.name,
    email: state.email,
    emoji: state.emoji,
    role: state.role,
    regionId: state.regionId,
    districtId: state.districtId,
    circuitId: state.circuitId,
    schoolId: state.schoolId,
    classId: state.classId,
    classIds: state.classIds,
    childIds: state.childIds,
    sessionVersion: state.sessionVersion,
    subscriptionActive: state.subscriptionActive,
    subscriptionEndsAt: state.subscriptionEndsAt,
    subscriptionSource: state.subscriptionSource,
  };
}

/**
 * Server-only. Redirects to login when there is no session.
 * `allowUnsubscribed` is used by /subscribe itself so the optional platform-wide
 * paywall never creates a redirect loop on the page students use to subscribe.
 */
export async function requireScope(options?: { allowUnsubscribed?: boolean }): Promise<Scope> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const user = session.user;

  // Password resets bump sessionVersion, so a cookie issued before the reset
  // stops working immediately instead of lasting another 12 hours.
  const state = await getSessionState(user.id);
  if (!state || !sessionIsCurrent(state, user.sessionVersion)) redirect("/login?expired=1");

  const scope = liveScope(user.id, state);

  // A Control Room suspension takes effect immediately for every page, even
  // when the person already has a valid 12-hour session cookie.
  if (await getAreaSuspension(scope.id)) redirect("/suspended");

  // Self-registered students stay blocked until an admin approves them.
  if (state.registrationSource === "SELF" && state.approvalStatus !== "APPROVED") {
    redirect("/pending-approval");
  }

  // Optional platform-wide paywall. Off by default so core learning, results
  // and attendance stay free; turn on only with institutional authorisation.
  if (
    !options?.allowUnsubscribed &&
    scope.role === Role.STUDENT &&
    process.env.SUBSCRIPTION_GATE_ALL_STUDENTS === "true" &&
    !state.subscriptionActive
  ) {
    redirect("/subscribe");
  }

  return scope;
}

/**
 * Per-feature entitlement gate. Use on optional/enrichment pages and their
 * server actions (e.g. the Arcade) without blocking core school records.
 */
export async function requireActiveSubscription(scope: Scope): Promise<void> {
  if (scope.role !== Role.STUDENT || scope.subscriptionActive) return;
  redirect("/subscribe?reason=feature");
}

export async function getOptionalScope(): Promise<Scope | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  const user = session.user;

  const state = await getSessionState(user.id);
  if (!state || !sessionIsCurrent(state, user.sessionVersion)) return null;

  return liveScope(user.id, state);
}

/* ------------------------------------------------------------------ */
/* Prisma where builders — every tenant query starts from one of these  */
/* ------------------------------------------------------------------ */

export function regionWhere(scope: Scope): Prisma.RegionWhereInput {
  return scope.role === Role.SUPER_ADMIN ? {} : { id: scope.regionId ?? NONE };
}

export function districtWhere(scope: Scope): Prisma.DistrictWhereInput {
  if (scope.role === Role.SUPER_ADMIN) return {};
  if (scope.role === Role.REGION_ADMIN) return { regionId: scope.regionId ?? NONE };
  return { id: scope.districtId ?? NONE };
}

export function circuitWhere(scope: Scope): Prisma.CircuitWhereInput {
  if (scope.role === Role.SUPER_ADMIN) return {};
  if (scope.role === Role.REGION_ADMIN) return { district: { regionId: scope.regionId ?? NONE } };
  if (scope.role === Role.DISTRICT_ADMIN) return { districtId: scope.districtId ?? NONE };
  return { id: scope.circuitId ?? NONE };
}

export function schoolWhere(scope: Scope): Prisma.SchoolWhereInput {
  switch (scope.role) {
    case Role.SUPER_ADMIN:
      return {};
    case Role.REGION_ADMIN:
      return { circuit: { district: { regionId: scope.regionId ?? NONE } } };
    case Role.DISTRICT_ADMIN:
      return { circuit: { districtId: scope.districtId ?? NONE } };
    case Role.CIRCUIT_ADMIN:
      return { circuitId: scope.circuitId ?? NONE };
    default:
      return { id: scope.schoolId ?? NONE };
  }
}

export function classWhere(scope: Scope): Prisma.SchoolClassWhereInput {
  switch (scope.role) {
    case Role.SUPER_ADMIN:
      return {};
    case Role.REGION_ADMIN:
      return { school: { circuit: { district: { regionId: scope.regionId ?? NONE } } } };
    case Role.DISTRICT_ADMIN:
      return { school: { circuit: { districtId: scope.districtId ?? NONE } } };
    case Role.CIRCUIT_ADMIN:
      return { school: { circuitId: scope.circuitId ?? NONE } };
    case Role.SCHOOL_ADMIN:
      return { schoolId: scope.schoolId ?? NONE };
    case Role.TEACHER:
      // schoolId is repeated here so a stale JWT class id can never cross schools.
      return {
        id: { in: scope.classIds.length ? scope.classIds : [NONE] },
        schoolId: scope.schoolId ?? NONE,
      };
    case Role.STUDENT:
      return { id: scope.classId ?? NONE, schoolId: scope.schoolId ?? NONE };
    default:
      return { id: NONE }; // Parents get their children's classes via explicit child ids.
  }
}

export function userWhere(scope: Scope): Prisma.UserWhereInput {
  switch (scope.role) {
    case Role.SUPER_ADMIN:
      return {};
    case Role.REGION_ADMIN:
      return { regionId: scope.regionId ?? NONE };
    case Role.DISTRICT_ADMIN:
      return { districtId: scope.districtId ?? NONE };
    case Role.CIRCUIT_ADMIN:
      return { circuitId: scope.circuitId ?? NONE };
    case Role.SCHOOL_ADMIN:
      return { schoolId: scope.schoolId ?? NONE };
    case Role.TEACHER:
      return {
        OR: [
          { id: scope.id },
          { schoolId: scope.schoolId ?? NONE, classId: { in: scope.classIds.length ? scope.classIds : [NONE] } },
        ],
      };
    case Role.PARENT:
      return { id: { in: scope.childIds.length ? scope.childIds : [NONE] } };
    default:
      return { id: scope.id };
  }
}

/** Announcements visible to this user: national + their own chain, never a sibling's. */
export function announcementWhere(scope: Scope): Prisma.AnnouncementWhereInput {
  if (scope.role === Role.SUPER_ADMIN) return {};
  const or: Prisma.AnnouncementWhereInput[] = [
    { regionId: null, districtId: null, circuitId: null, schoolId: null },
  ];
  if (scope.regionId)
    or.push({
      regionId: scope.regionId,
      districtId: null,
      circuitId: null,
      schoolId: null,
    });
  if (scope.regionId && scope.districtId)
    or.push({
      regionId: scope.regionId,
      districtId: scope.districtId,
      circuitId: null,
      schoolId: null,
    });
  if (scope.districtId && scope.circuitId)
    or.push({
      districtId: scope.districtId,
      circuitId: scope.circuitId,
      schoolId: null,
    });
  if (scope.circuitId && scope.schoolId)
    or.push({ circuitId: scope.circuitId, schoolId: scope.schoolId });
  return { OR: or };
}

/** True when a target record sits entirely inside this user's chain. */
export function isInScope(scope: Scope, target: GeoTarget): boolean {
  if (scope.role === Role.SUPER_ADMIN) return true;
  if (scope.regionId && target.regionId && scope.regionId !== target.regionId) return false;
  if (scope.districtId && target.districtId && scope.districtId !== target.districtId) return false;
  if (scope.circuitId && target.circuitId && scope.circuitId !== target.circuitId) return false;
  if (scope.schoolId && target.schoolId && scope.schoolId !== target.schoolId) return false;
  return true;
}

export function assertInScope(scope: Scope, target: GeoTarget): void {
  if (!isInScope(scope, target)) throw new Error("🚫 That record is outside your area. Access denied.");
}

/**
 * School-level tenancy. Every school admin / teacher / learner action calls
 * this, so one school can never read or write another school's rows even when
 * a forged id arrives through a form or query string.
 */
export function assertSchoolScope(scope: Scope, schoolId: string | null | undefined): void {
  if (scope.role === Role.SUPER_ADMIN) return;
  if (!schoolId || schoolId !== scope.schoolId)
    throw new Error("🚫 That record belongs to a different school. Access denied.");
}

/** The caller's own school id, or a clear error when they have none. */
export function schoolIdFor(scope: Scope): string {
  if (!scope.schoolId) throw new Error("You are not attached to a school.");
  return scope.schoolId;
}

/** Scope fields a new record should inherit from its creator. */
export function inheritedScope(scope: Scope): GeoTarget {
  return {
    regionId: scope.regionId,
    districtId: scope.districtId,
    circuitId: scope.circuitId,
    schoolId: scope.schoolId,
  };
}
