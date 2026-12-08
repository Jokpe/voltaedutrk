import type { SiteLevel } from "@prisma/client";

/** The four kinds of automatically generated public website. */
export const SITE_LEVELS: { level: SiteLevel; prefix: string; label: string; emoji: string }[] = [
  { level: "REGION", prefix: "r", label: "Region", emoji: "🌍" },
  { level: "DISTRICT", prefix: "d", label: "District", emoji: "🏙️" },
  { level: "CIRCUIT", prefix: "c", label: "Circuit", emoji: "🧭" },
  { level: "SCHOOL", prefix: "s", label: "School", emoji: "🏫" },
];

export const SITE_PREFIX: Record<SiteLevel, string> = {
  REGION: "r",
  DISTRICT: "d",
  CIRCUIT: "c",
  SCHOOL: "s",
};

export const SITE_LABEL: Record<SiteLevel, string> = {
  REGION: "Region",
  DISTRICT: "District",
  CIRCUIT: "Circuit",
  SCHOOL: "School",
};

export const SITE_EMOJI: Record<SiteLevel, string> = {
  REGION: "🌍",
  DISTRICT: "🏙️",
  CIRCUIT: "🧭",
  SCHOOL: "🏫",
};

/** Turns "Kumasi Metropolitan District" into "kumasi-metropolitan". */
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/g, "");
}

/** Shorter, friendlier automatic slugs: /r/ashanti rather than /r/ashanti-region. */
export function baseSlug(name: string, level: SiteLevel): string {
  const trimmed = name.replace(/\s+(region|district|circuit)$/i, "").trim();
  return slugify(trimmed) || slugify(name) || level.toLowerCase();
}

/** Public base URL. Set NEXT_PUBLIC_SITE_URL in production; falls back to app URL. */
export function siteBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function sitePath(level: SiteLevel, slug: string): string {
  return `/${SITE_PREFIX[level]}/${slugify(slug)}`;
}

export function siteHref(level: SiteLevel, slug: string): string {
  return `${siteBaseUrl()}${sitePath(level, slug)}`;
}

/**
 * Child safety: public leaderboards show only a first name plus one initial.
 * "Fafali Sodzi" → "Fafali S." and "Emefa Dziwornu" → "Emefa D."
 */
export function shortName(fullName: string): string {
  const words = fullName
    .replace(/^(mr|mrs|miss|dr)\.?\s+/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "Learner";
  if (words.length === 1) return words[0];
  return `${words[0]} ${words[words.length - 1][0]?.toUpperCase() ?? ""}.`;
}

export const DEFAULT_PRIMARY = "#7c5cff";
export const DEFAULT_ACCENT = "#2ec4a6";

export function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

export function defaultAbout(level: SiteLevel, name: string): string {
  const label = SITE_LABEL[level].toLowerCase();
  return `Welcome to the official JOKPE EDUTRK page for ${name}. We are building a joyful, safe place to learn, play and grow across every ${label} in Ghana.`;
}
