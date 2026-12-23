/**
 * Default subject catalog. Super Admins can add more global subjects; schools
 * assign from this national catalog so reporting stays consistent.
 *
 * "Science" is the umbrella subject for Agric, Technical Drawing and every
 * other science-related branch. Religious studies is intentionally excluded.
 */
export const DEFAULT_SUBJECTS = [
  { name: "English", code: "ENG", emoji: "??" },
  { name: "Mathematics", code: "MTH", emoji: "??" },
  { name: "Science", code: "SCI", emoji: "??" },
  { name: "History", code: "HIS", emoji: "??" },
  { name: "Social Studies", code: "SST", emoji: "??" },
  { name: "Computing", code: "COM", emoji: "??" },
] as const;

export type DefaultSubjectCode = (typeof DEFAULT_SUBJECTS)[number]["code"];

const byName = new Map(DEFAULT_SUBJECTS.map((subject) => [subject.name.toLowerCase(), subject]));
const byCode = new Map(DEFAULT_SUBJECTS.map((subject) => [subject.code.toUpperCase(), subject]));

export function defaultSubjectByName(name: string) {
  return byName.get(name.trim().toLowerCase()) ?? null;
}

export function defaultSubjectByCode(code: string) {
  return byCode.get(code.trim().toUpperCase()) ?? null;
}

export function isDefaultSubject(name: string, code: string) {
  const byNameMatch = defaultSubjectByName(name);
  const byCodeMatch = defaultSubjectByCode(code);
  if (!byNameMatch || !byCodeMatch) return false;
  return byNameMatch.code === byCodeMatch.code;
}

export function normalizeSubjectName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function normalizeSubjectCode(value: string) {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
}

export function normalizeSubjectEmoji(value: string) {
  const trimmed = value.trim();
  return trimmed ? Array.from(trimmed).slice(0, 4).join("") : "??";
}

export const SUBJECT_SCOPE_NOTE =
  "Default subjects: English, Mathematics, Science, History, Social Studies and Computing. Science covers Agric, Technical Drawing and other science-related branches. Religious studies is not offered. The Super Admin can add more national subjects when needed.";
