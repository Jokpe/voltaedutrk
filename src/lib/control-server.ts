import { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  globalSubscriptionMode,
  resolveSubscriptionAccess,
  type GlobalSubscriptionMode,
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

export async function getControlRoomData(options?: {
  studentQuery?: string;
  overriddenOnly?: boolean;
  areaQuery?: string;
}) {
  const now = new Date();
  const studentQuery = options?.studentQuery?.trim().slice(0, 80) || "";
  const areaQuery = options?.areaQuery?.trim().slice(0, 80) || "";
  // Suspension tables render interactive forms per row. Loading all 6,500+
  // schools at once produced a ~25 MB page that froze hydration and made
  // every button on the Control Room appear unresponsive on school networks.
  // Show every suspended area plus up to 60 exact search matches instead.
  const areaWhere = (query: string) => ({
    OR: [
      { suspendedAt: { not: null } },
      ...(query
        ? [
            { name: { contains: query, mode: "insensitive" as const } },
            { code: { contains: query, mode: "insensitive" as const } },
          ]
        : []),
    ],
  });
  const since30 = new Date(now.getTime() - 30 * 86_400_000);
  const since7 = new Date(now.getTime() - 7 * 86_400_000);
  const startOfDay = new Date(now);
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [
    roleCounts,
    regionCount,
    districtCount,
    circuitCount,
    schoolCount,
    activeToday,
    pendingInvites,
    announcementCount,
    regionActivityRows,
    schoolPerformance,
    invites,
    regions,
    districts,
    schools,
    suspendedDistrictCount,
    suspendedSchoolCount,
    recentLogs,
    globalControl,
    students,
    subscriptionOverrideCount,
  ] = await Promise.all([
    prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
    prisma.region.count(),
    prisma.district.count(),
    prisma.circuit.count(),
    prisma.school.count(),
    prisma.user.count({ where: { lastLoginAt: { gte: startOfDay } } }),
    prisma.invite.count({ where: { status: "PENDING", expiresAt: { gt: now } } }),
    prisma.announcement.count(),
    prisma.$queryRaw<RegionActivity[]>`
      SELECT
        r.id,
        r.name,
        (SELECT COUNT(*) FROM users u WHERE u."regionId" = r.id)::int AS "userCount",
        (SELECT COUNT(*) FROM users u
          WHERE u."regionId" = r.id AND u."lastLoginAt" >= ${since30})::int AS "activeUsers",
        (SELECT COUNT(*) FROM game_plays gp
          JOIN users u ON u.id = gp."userId"
          WHERE u."regionId" = r.id AND gp."createdAt" >= ${since7})::int AS "gamePlays",
        (SELECT COUNT(*) FROM scores sc
          JOIN users u ON u.id = sc."studentId"
          WHERE u."regionId" = r.id AND sc."updatedAt" >= ${since30})::int AS "recentScores",
        (SELECT COUNT(*) FROM attendance a
          JOIN users u ON u.id = a."studentId"
          WHERE u."regionId" = r.id AND a.date >= ${since30}::date)::int AS "recentAttendance"
      FROM regions r
      ORDER BY r.name ASC
    `,
    prisma.$queryRaw<SchoolPerformance[]>`
      SELECT
        s.id,
        s.name,
        r.name AS "regionName",
        AVG(sc.value)::float AS "average",
        COUNT(sc.id)::int AS "marks"
      FROM schools s
      JOIN circuits c ON c.id = s."circuitId"
      JOIN districts d ON d.id = c."districtId"
      JOIN regions r ON r.id = d."regionId"
      JOIN classes cl ON cl."schoolId" = s.id
      JOIN scores sc ON sc."classId" = cl.id
      GROUP BY s.id, s.name, r.name
      HAVING COUNT(sc.id) >= 3
      ORDER BY "average" DESC, "marks" DESC
      LIMIT 8
    `,
    prisma.invite.findMany({
      include: inviteInclude,
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.region.findMany({
      include: { _count: { select: { districts: true, users: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.district.findMany({
      where: areaWhere(areaQuery),
      include: {
        region: { select: { name: true } },
        _count: { select: { circuits: true, schools: true, users: true } },
      },
      orderBy: { name: "asc" },
      take: 60,
    }),
    prisma.school.findMany({
      where: areaWhere(areaQuery),
      include: {
        circuit: { select: { name: true } },
        district: { select: { name: true } },
        _count: { select: { users: true, classes: true } },
      },
      orderBy: { name: "asc" },
      take: 60,
    }),
    prisma.district.count({ where: { suspendedAt: { not: null } } }),
    prisma.school.count({ where: { suspendedAt: { not: null } } }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        actorName: true,
        action: true,
        summary: true,
        createdAt: true,
      },
    }),
    prisma.subscriptionControl.findUnique({ where: { key: "GLOBAL" } }),
    prisma.user.findMany({
      where: {
        role: Role.STUDENT,
        ...(studentQuery
          ? {
              OR: [
                { name: { contains: studentQuery, mode: "insensitive" } },
                { email: { contains: studentQuery, mode: "insensitive" } },
              ],
            }
          : {}),
        ...(options?.overriddenOnly
          ? { subscriptionOverride: { is: { override: { not: "NONE" } } } }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        school: { select: { name: true } },
        subscription: { select: { status: true, endsAt: true } },
        subscriptionOverride: { select: { override: true, reason: true, updatedAt: true } },
      },
      orderBy: [{ name: "asc" }, { email: "asc" }],
      take: 100,
    }),
    prisma.studentSubscriptionOverride.count({ where: { override: { not: "NONE" } } }),
  ]);

  const countByRole: Record<string, number> = {};
  for (const row of roleCounts) countByRole[row.role] = row._count._all;

  const ranking = rankRegions(regionActivityRows);
  const mostActiveRegion = ranking.find((row) => row.activity > 0) ?? null;
  const topRegions = ranking.slice(0, 7);
  const pendingRegions = regions.filter((region) => !region.approved);
  const suspendedAreas =
    regions.filter((region) => region.suspendedAt || !region.approved).length +
    suspendedDistrictCount +
    suspendedSchoolCount;

  const globalMode: GlobalSubscriptionMode = globalSubscriptionMode(globalControl?.forceEnabled);
  const subscriptionStudents = students.map((student) => {
    const override = (student.subscriptionOverride?.override ?? "NONE") as StudentOverrideMode;
    const paidActive =
      student.subscription?.status === "ACTIVE" && student.subscription.endsAt.getTime() > now.getTime();
    const access = resolveSubscriptionAccess({ globalMode, override, paidActive });
    return {
      id: student.id,
      name: student.name,
      email: student.email,
      schoolName: student.school?.name ?? "—",
      override,
      overrideReason: student.subscriptionOverride?.reason ?? null,
      paidEndsAt: student.subscription?.endsAt.toISOString() ?? null,
      paidActive,
      active: access.active,
      source: access.source as SubscriptionSource,
    };
  });

  return {
    now,
    totals: {
      regions: regionCount,
      districts: districtCount,
      circuits: circuitCount,
      schools: schoolCount,
      teachers: countByRole[Role.TEACHER] ?? 0,
      students: countByRole[Role.STUDENT] ?? 0,
      parents: countByRole[Role.PARENT] ?? 0,
      users: roleCounts.reduce((sum: number, row) => sum + row._count._all, 0),
      activeToday,
      pendingInvites,
      announcements: announcementCount,
      suspendedAreas,
      suspendedRegions: regions.filter((region) => region.suspendedAt || !region.approved).length,
      suspendedDistricts: suspendedDistrictCount,
      suspendedSchools: suspendedSchoolCount,
    },
    regionActivity: ranking,
    topRegions,
    mostActiveRegion,
    schoolPerformance,
    bestSchool: schoolPerformance[0] ?? null,
    invites,
    regions,
    districts,
    schools,
    pendingRegions,
    recentLogs,
    subscriptionControl: {
      mode: globalMode,
      reason: globalControl?.reason ?? null,
      updatedAt: globalControl?.updatedAt.toISOString() ?? null,
      overriddenCount: subscriptionOverrideCount,
    },
    subscriptionStudents,
  };
}
