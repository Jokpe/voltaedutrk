/**
 * Pure helpers for the Super Admin Control Room. No Prisma imports so the
 * ranking rules can be unit-tested without a database.
 */

export type RegionActivity = {
  id: string;
  name: string;
  userCount: number;
  activeUsers: number;
  gamePlays: number;
  recentScores: number;
  recentAttendance: number;
};

export type SchoolPerformance = {
  id: string;
  name: string;
  regionName: string;
  average: number;
  marks: number;
};

export type RankedRegion = RegionActivity & {
  activity: number;
  rank: number;
  share: number;
};

export type AreaStatus = "ACTIVE" | "PENDING" | "SUSPENDED";

/**
 * A single, explainable activity index. Logins are worth the most because a
 * person actually using the platform is the clearest sign of a live region.
 */
export const ACTIVITY_WEIGHTS = {
  activeUser: 5,
  gamePlay: 2,
  score: 4,
  attendance: 1,
} as const;

export function activityScore(row: RegionActivity): number {
  return (
    row.activeUsers * ACTIVITY_WEIGHTS.activeUser +
    row.gamePlays * ACTIVITY_WEIGHTS.gamePlay +
    row.recentScores * ACTIVITY_WEIGHTS.score +
    row.recentAttendance * ACTIVITY_WEIGHTS.attendance
  );
}

/** Highest activity first, then the busiest population, then name for stable ties. */
export function rankRegions(rows: RegionActivity[]): RankedRegion[] {
  const scored = rows.map((row) => ({ ...row, activity: activityScore(row) }));
  scored.sort(
    (a, b) =>
      b.activity - a.activity ||
      b.userCount - a.userCount ||
      a.name.localeCompare(b.name)
  );

  const top = scored[0]?.activity ?? 0;
  return scored.map((row, index) => ({
    ...row,
    rank: index + 1,
    share: top > 0 ? Math.round((row.activity / top) * 100) : 0,
  }));
}

export function areaStatus(approved: boolean, suspendedAt: Date | string | null): AreaStatus {
  if (suspendedAt) return "SUSPENDED";
  if (!approved) return "PENDING";
  return "ACTIVE";
}

export const AREA_STATUS_LABEL: Record<AreaStatus, string> = {
  ACTIVE: "Active",
  PENDING: "Awaiting approval",
  SUSPENDED: "Suspended",
};

/** Compact human numbers for the big control-room tiles. */
export function compactNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (Math.abs(safe) >= 1_000_000) return `${(safe / 1_000_000).toFixed(1)}M`;
  if (Math.abs(safe) >= 10_000) return `${(safe / 1_000).toFixed(1)}k`;
  return Math.round(safe).toLocaleString("en-GB");
}

/** Percentage of a maximum, clamped to 0..100 for safe CSS widths. */
export function percentOf(value: number, maximum: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(maximum) || maximum <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((value / maximum) * 100)));
}

/** A friendly one-line reason for the spotlight cards. */
export function activitySummary(row: RegionActivity): string {
  const count = (value: number, one: string, many: string) =>
    `${value} ${value === 1 ? one : many}`;
  const parts: string[] = [];
  if (row.activeUsers) parts.push(count(row.activeUsers, "active person", "active people"));
  if (row.gamePlays) parts.push(count(row.gamePlays, "arcade round", "arcade rounds"));
  if (row.recentScores) parts.push(count(row.recentScores, "mark updated", "marks updated"));
  if (row.recentAttendance) parts.push(count(row.recentAttendance, "attendance entry", "attendance entries"));
  return parts.length ? parts.join(" · ") : "No activity in the last 30 days yet.";
}
