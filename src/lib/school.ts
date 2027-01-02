/**
 * Client-safe school rules. Used by server actions, pages and the browser PDF
 * generator, so the promotion ladder and 30/70 formula live in one place.
 */

export const CLASS_LEVELS = [
  "KG 1",
  "KG 2",
  "Basic 1",
  "Basic 2",
  "Basic 3",
  "Basic 4",
  "Basic 5",
  "Basic 6",
  "JHS 1",
  "JHS 2",
  "JHS 3",
  "SHS 1",
  "SHS 2",
  "SHS 3",
] as const;

export type ClassLevel = (typeof CLASS_LEVELS)[number];

/**
 * Single, non-duplicated display label for a class.
 * "KG 1" + "KG 1" -> "KG 1", "KG 1 A" + "KG 1" -> "KG 1",
 * while distinct streams like "Basic 1 B" stay clear as "Basic 1 B".
 */
export function classLabel(name: string, level?: string | null): string {
  const cleanName = name.trim();
  const canonical = CLASS_LEVELS.find(
    (item) => item.toLowerCase() === (level ?? "").trim().toLowerCase(),
  );
  const cleanLevel = canonical ?? level?.trim() ?? "";
  if (!cleanLevel) return cleanName;
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const a = normalize(cleanName);
  const b = normalize(cleanLevel);
  if (a === b) return cleanLevel;
  if (a.endsWith("a") && a.slice(0, -1) === b) return cleanLevel;
  return cleanName;
}

/** KG1 - KG2 - Basic 1...6 - JHS1...3 - SHS1...3 - graduation. */
export function nextLevel(level: string): ClassLevel | null {
  const index = CLASS_LEVELS.indexOf(level.trim() as ClassLevel);
  if (index < 0 || index === CLASS_LEVELS.length - 1) return null;
  return CLASS_LEVELS[index + 1];
}

/** Only the immediate next level is a promotion - no skipping SHS 1 - SHS 3. */
export function isPromotion(from: string, to: string): boolean {
  return nextLevel(from.trim()) === to.trim();
}

export const CLASSWORK_PERCENT = 30;
export const EXAM_PERCENT = 70;

/** Classwork 30% + Exam 70% = Total. Always rounded to 1 decimal place. */
export function weightedTotal(classwork: number | null, exam: number | null): number {
  const cw = classwork ?? 0;
  const ex = exam ?? 0;
  return Math.round((cw * 0.3 + ex * 0.7) * 10) / 10;
}

export function gradeComment(total: number): string {
  if (total >= 80) return "Excellent";
  if (total >= 60) return "Very good";
  if (total >= 50) return "Good";
  if (total >= 40) return "Keep going";
  return "Needs practice";
}

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;

export const PERIODS = [
  { period: 1, startTime: "08:00", endTime: "08:45" },
  { period: 2, startTime: "08:45", endTime: "09:30" },
  { period: 3, startTime: "09:45", endTime: "10:30" },
  { period: 4, startTime: "10:30", endTime: "11:15" },
  { period: 5, startTime: "11:30", endTime: "12:15" },
  { period: 6, startTime: "12:15", endTime: "13:00" },
  { period: 7, startTime: "14:00", endTime: "14:45" },
  { period: 8, startTime: "14:45", endTime: "15:30" },
] as const;

export const PERIOD_COLORS = [
  "bg-grape text-white",
  "bg-sky text-ink",
  "bg-mint text-white",
  "bg-sunshine text-ink",
  "bg-bubblegum text-white",
  "bg-tangerine text-white",
  "bg-sky text-ink",
  "bg-grape text-white",
] as const;
