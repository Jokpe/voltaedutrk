import { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  globalSubscriptionMode,
  resolveSubscriptionAccess,
  type StudentOverrideMode,
  type SubscriptionSource,
} from "@/lib/billing/control";
import {
  rankRegions,
  type RegionActivity,
  type SchoolPerformance,
} from "@/lib/control";

const inviteInclude = {
  inviter: { select: { name: true, emoji: true } },
  invitee: { select: { name: true, emoji: true } },
  region: { select: { name: true } },
  district: { select: { name: true } },
  circuit: { select: { name: true } },
  school: { select: { name: true } },
} as const;

export type ControlInvite = Prisma.InviteGetPayload<{ include: typeof inviteInclude }>;

type Totals = {
  users: number; students: number; teachers: number; parents: number;
  regions: number; districts: number; circuits: number; schools: number;
  activeToday: number; pendingInvites: number; announcements: number;
  suspendedRegions: number; suspendedDistricts: number; suspendedSchools: number; suspendedAreas: number;
};
type ControlAnalytics = { totals: Totals; topRegions: ReturnType<typeof rankRegions>; bestSchool: SchoolPerformance | null };
const EMPTY_TOTALS: Totals = { users: 0, students: 0, teachers: 0, parents: 0, regions: 0, districts: 0, circuits: 0, schools: 0, activeToday: 0, pendingInvites: 0, announcements: 0, suspendedRegions: 0, suspendedDistricts: 0, suspendedSchools: 0, suspendedAreas: 0 };
const SNAPSHOT_KEY = "GLOBAL";
const SNAPSHOT_FRESH_MS = 60_000;
const SNAPSHOT_STALE_MS = 5 * 60_000;
let refreshInFlight: Promise<void> | null = null;

function startOfToday() { const now = new Date(); return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())); }

async function computeAnalytics(): Promise<ControlAnalytics> {
  const now = new Date();
  const today = startOfToday();
  const last30 = new Date(now.getTime() - 30 * 86400000);
  const last7 = new Date(now.getTime() - 7 * 86400000);
  const [byRole, activeToday, pendingInvites, regions, districts, circuits, schools, suspendedRegions, suspendedDistricts, suspendedSchools, announcements, regionRows, schoolRows] = await Promise.all([
    prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
    prisma.user.count({ where: { lastLoginAt: { gte: today } } }),
    prisma.invite.count({ where: { status: "PENDING", expiresAt: { gt: now } } }),
    prisma.region.count(), prisma.district.count(), prisma.circuit.count(), prisma.school.count(),
    prisma.region.count({ where: { suspendedAt: { not: null } } }),
    prisma.district.count({ where: { suspendedAt: { not: null } } }),
    prisma.school.count({ where: { suspendedAt: { not: null } } }),
    prisma.announcement.count(),
    prisma.$queryRaw<RegionActivity[]>(Prisma.sql`
      WITH active_users AS (SELECT "regionId" id, COUNT(*)::int "activeUsers" FROM "users" WHERE "lastLoginAt" >= ${last30} AND "regionId" IS NOT NULL GROUP BY "regionId"),
      game_counts AS (SELECT u."regionId" id, COUNT(gp.id)::int "gamePlays" FROM "game_plays" gp JOIN "users" u ON u.id=gp."userId" WHERE gp."createdAt" >= ${last7} AND u."regionId" IS NOT NULL GROUP BY u."regionId"),
      score_counts AS (SELECT u."regionId" id, COUNT(sc.id)::int "recentScores" FROM "scores" sc JOIN "users" u ON u.id=sc."studentId" WHERE sc."updatedAt" >= ${last30} AND u."regionId" IS NOT NULL GROUP BY u."regionId"),
      attendance_counts AS (SELECT u."regionId" id, COUNT(a.id)::int "recentAttendance" FROM "attendance" a JOIN "users" u ON u.id=a."studentId" WHERE a."date" >= ${last30}::date AND u."regionId" IS NOT NULL GROUP BY u."regionId"),
      users_by_region AS (SELECT "regionId" id, COUNT(*)::int "userCount" FROM "users" WHERE "regionId" IS NOT NULL GROUP BY "regionId")
      SELECT r.id, r.name, COALESCE(ubr."userCount",0) "userCount", COALESCE(au."activeUsers",0) "activeUsers", COALESCE(gc."gamePlays",0) "gamePlays", COALESCE(sc."recentScores",0) "recentScores", COALESCE(ac."recentAttendance",0) "recentAttendance"
      FROM "regions" r LEFT JOIN users_by_region ubr ON ubr.id=r.id LEFT JOIN active_users au ON au.id=r.id LEFT JOIN game_counts gc ON gc.id=r.id LEFT JOIN score_counts sc ON sc.id=r.id LEFT JOIN attendance_counts ac ON ac.id=r.id`),
    prisma.$queryRaw<SchoolPerformance[]>(Prisma.sql`
      SELECT s.id, s.name, COALESCE(r.name,'Unassigned region') "regionName", COALESCE(AVG(sc.value),0)::float average, COUNT(sc.id)::int marks
      FROM "schools" s
      LEFT JOIN "regions" r ON r.id = (SELECT d."regionId" FROM "districts" d WHERE d.id = COALESCE(s."districtId",(SELECT c."districtId" FROM "circuits" c WHERE c.id=s."circuitId")) LIMIT 1)
      LEFT JOIN "classes" c ON c."schoolId"=s.id LEFT JOIN "scores" sc ON sc."classId"=c.id
      GROUP BY s.id,s.name,r.name HAVING COUNT(sc.id) >= 3 ORDER BY AVG(sc.value) DESC, COUNT(sc.id) DESC, s.name ASC LIMIT 1`),
  ]);
  const count = (role: Role) => byRole.find((row) => row.role === role)?._count._all ?? 0;
  const totals: Totals = { users: byRole.reduce((s,r)=>s+r._count._all,0), students: count(Role.STUDENT), teachers: count(Role.TEACHER), parents: count(Role.PARENT), regions, districts, circuits, schools, activeToday, pendingInvites, announcements, suspendedRegions, suspendedDistricts, suspendedSchools, suspendedAreas: suspendedRegions + suspendedDistricts + suspendedSchools };
  return { totals, topRegions: rankRegions(regionRows), bestSchool: schoolRows[0] ?? null };
}

async function readSnapshot(): Promise<(ControlAnalytics & { computedAt: Date }) | null> {
  try {
    const row = await prisma.controlRoomSnapshot.findUnique({ where: { key: SNAPSHOT_KEY } });
    if (!row) return null;
    return {
      totals: row.totals as unknown as Totals,
      topRegions: row.topRegions as unknown as ReturnType<typeof rankRegions>,
      bestSchool: (row.bestSchool as unknown as SchoolPerformance | null) ?? null,
      computedAt: row.computedAt,
    };
  } catch {
    return null;
  }
}

async function writeSnapshot(data: ControlAnalytics) {
  try {
    const totals = data.totals as unknown as Prisma.InputJsonValue;
    const topRegions = data.topRegions as unknown as Prisma.InputJsonValue;
    const bestSchool = (data.bestSchool ?? Prisma.JsonNull) as unknown as Prisma.InputJsonValue;
    await prisma.controlRoomSnapshot.upsert({
      where: { key: SNAPSHOT_KEY },
      create: { key: SNAPSHOT_KEY, computedAt: new Date(), totals, topRegions, bestSchool },
      update: { computedAt: new Date(), totals, topRegions, bestSchool },
    });
  } catch {
    /* snapshot table may not exist yet; analytics still returned */
  }
}

async function refreshSnapshotInBackground() {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const data = await computeAnalytics();
      await writeSnapshot(data);
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function getControlRoomAnalytics(options?: { force?: boolean }): Promise<ControlAnalytics & { computedAt: Date | null; stale: boolean }> {
  const snap = await readSnapshot();
  const age = snap ? Date.now() - new Date(snap.computedAt).getTime() : Infinity;
  if (snap && age < SNAPSHOT_FRESH_MS && !options?.force) return { ...snap, stale: false };

  // If we have a snapshot (even stale), serve it immediately and refresh in background.
  if (snap && !options?.force) {
    if (age >= SNAPSHOT_FRESH_MS) void refreshSnapshotInBackground();
    return { ...snap, stale: age >= SNAPSHOT_STALE_MS };
  }

  try {
    const data = await computeAnalytics();
    await writeSnapshot(data);
    return { ...data, computedAt: new Date(), stale: false };
  } catch {
    if (snap) return { ...snap, stale: true };
    return { totals: EMPTY_TOTALS, topRegions: [], bestSchool: null, computedAt: null, stale: true };
  }
}

export async function getControlRoomData(options?: { studentQuery?: string; overriddenOnly?: boolean; areaQuery?: string; }) {
  const studentQuery = options?.studentQuery?.trim().slice(0, 80) || "";
  const areaQuery = options?.areaQuery?.trim().slice(0, 80) || "";
  const suspendedOnly = !areaQuery;
  const areaFilter = areaQuery
    ? { OR: [{ name: { contains: areaQuery, mode: "insensitive" as const } }, { code: { contains: areaQuery, mode: "insensitive" as const } }] }
    : { suspendedAt: { not: null as Date | null } };

  const [analytics, regions, districts, schools, invites, recentLogs, globalSetting, overrideCount, studentRows] = await Promise.all([
    getControlRoomAnalytics(),
    prisma.region.findMany({ orderBy: [{ suspendedAt: "desc" }, { approved: "asc" }, { name: "asc" }], include: { _count: { select: { districts: true, users: true } } } }),
    prisma.district.findMany({ where: areaFilter, orderBy: [{ suspendedAt: "desc" }, { name: "asc" }], take: 60, include: { region: { select: { name: true } }, _count: { select: { circuits: true, schools: true, users: true } } } }),
    prisma.school.findMany({ where: areaFilter, orderBy: [{ suspendedAt: "desc" }, { name: "asc" }], take: 60, include: { circuit: { select: { name: true } }, district: { select: { name: true } }, _count: { select: { users: true, classes: true } } } }),
    prisma.invite.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: inviteInclude }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 12 }),
    prisma.subscriptionControl.findUnique({ where: { key: "GLOBAL" } }),
    prisma.studentSubscriptionOverride.count({ where: { override: { not: "NONE" } } }),
    prisma.user.findMany({
      where: {
        role: Role.STUDENT,
        ...(options?.overriddenOnly ? { subscriptionOverride: { is: { override: { not: "NONE" } } } } : {}),
        ...(studentQuery
          ? {
              OR: [
                { email: { equals: studentQuery, mode: "insensitive" } },
                { name: { contains: studentQuery, mode: "insensitive" } },
                { email: { contains: studentQuery, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ subscriptionOverride: { updatedAt: "desc" } }, { name: "asc" }],
      take: studentQuery || options?.overriddenOnly ? 100 : 40,
      select: {
        id: true,
        name: true,
        email: true,
        school: { select: { name: true } },
        subscriptionOverride: { select: { override: true, reason: true } },
        subscription: { select: { status: true, endsAt: true } },
      },
    }),
  ]);

  const globalMode = globalSubscriptionMode(globalSetting?.forceEnabled);
  const subscriptionStudents = studentRows.map((student) => {
    const override = (student.subscriptionOverride?.override ?? "NONE") as StudentOverrideMode;
    const paidEndsAt =
      student.subscription?.status === "ACTIVE" && student.subscription.endsAt > new Date()
        ? student.subscription.endsAt
        : null;
    const access = resolveSubscriptionAccess({ globalMode, override, paidActive: Boolean(paidEndsAt) });
    return {
      id: student.id,
      name: student.name,
      email: student.email,
      schoolName: student.school?.name ?? "No school",
      override,
      overrideReason: student.subscriptionOverride?.reason ?? null,
      paidEndsAt: paidEndsAt?.toISOString() ?? null,
      paidActive: Boolean(paidEndsAt),
      active: access.active,
      source: access.source as SubscriptionSource,
    };
  });

  return {
    totals: analytics.totals,
    mostActiveRegion: analytics.topRegions[0] ?? null,
    topRegions: analytics.topRegions.slice(0, 8),
    bestSchool: analytics.bestSchool,
    analyticsComputedAt: analytics.computedAt?.toISOString() ?? null,
    analyticsStale: analytics.stale,
    pendingRegions: regions.filter((region) => !region.approved),
    regions,
    districts,
    schools,
    suspendedOnly,
    invites,
    recentLogs,
    subscriptionStudents,
    subscriptionControl: { mode: globalMode, reason: globalSetting?.reason ?? null, overriddenCount: overrideCount },
  };
}
