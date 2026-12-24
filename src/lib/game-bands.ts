/**
 * Maps a learner's class level onto the curriculum band used to pick Arcade
 * questions. Client-safe: no Prisma or server imports.
 */

export const GAME_BANDS = ["KG", "LOWER_PRIMARY", "UPPER_PRIMARY", "JHS", "SHS"] as const;
export type GameBand = (typeof GAME_BANDS)[number];

export const GAME_BAND_LEVELS: Record<GameBand, readonly string[]> = {
  KG: ["KG 1", "KG 2"],
  LOWER_PRIMARY: ["Basic 1", "Basic 2", "Basic 3"],
  UPPER_PRIMARY: ["Basic 4", "Basic 5", "Basic 6"],
  JHS: ["JHS 1", "JHS 2", "JHS 3"],
  SHS: ["SHS 1", "SHS 2", "SHS 3"],
};

export const GAME_BAND_META: Record<
  GameBand,
  { label: string; emoji: string; description: string; levels: readonly string[] }
> = {
  KG: {
    label: "Kindergarten",
    emoji: "🧸",
    description: "Counting, shapes, sounds, first words and the world around us.",
    levels: GAME_BAND_LEVELS.KG,
  },
  LOWER_PRIMARY: {
    label: "Lower Primary",
    emoji: "✏️",
    description: "Basic 1–3 numeracy, plants and animals, phonics and simple grammar.",
    levels: GAME_BAND_LEVELS.LOWER_PRIMARY,
  },
  UPPER_PRIMARY: {
    label: "Upper Primary",
    emoji: "📗",
    description: "Basic 4–6 fractions, measurement, agriculture, energy and sentence skills.",
    levels: GAME_BAND_LEVELS.UPPER_PRIMARY,
  },
  JHS: {
    label: "Junior High",
    emoji: "📘",
    description: "JHS 1–3 algebra, ratios, electricity, environment and comprehension.",
    levels: GAME_BAND_LEVELS.JHS,
  },
  SHS: {
    label: "Senior High",
    emoji: "🎓",
    description: "SHS 1–3 advanced practice in Maths, Science and English.",
    levels: GAME_BAND_LEVELS.SHS,
  },
};

export function isGameBand(value: string): value is GameBand {
  return (GAME_BANDS as readonly string[]).includes(value);
}

/** Best-fit curriculum band for a SchoolClass.level string or class name. */
export function gameBandForLevel(level: string | null | undefined): GameBand {
  const clean = (level ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  for (const band of GAME_BANDS) {
    if (GAME_BAND_LEVELS[band].some((item) => item.toLowerCase() === clean)) return band;
  }
  if (/^(kg|nursery|pre|creche|kinder)/.test(clean)) return "KG";
  if (/^(jhs|jss|junior)/.test(clean)) return "JHS";
  if (/^(shs|sss|senior)/.test(clean)) return "SHS";
  // Handles "Basic 2 A", "Primary 4", "Grade 6", "KG 2 B", etc.
  const match = clean.match(/(\d+)/);
  if (match) {
    const number = Number(match[1]);
    if (clean.includes("basic") || clean.includes("primary") || clean.includes("grade")) {
      return number <= 3 ? "LOWER_PRIMARY" : "UPPER_PRIMARY";
    }
    if (number <= 2) return "KG";
    if (number <= 3) return "LOWER_PRIMARY";
    if (number <= 6) return "UPPER_PRIMARY";
    if (number <= 9) return "JHS";
    return "SHS";
  }
  if (clean.includes("basic")) return "LOWER_PRIMARY";
  return "LOWER_PRIMARY";
}

export function levelsForBand(band: GameBand): readonly string[] {
  return GAME_BAND_LEVELS[band];
}
