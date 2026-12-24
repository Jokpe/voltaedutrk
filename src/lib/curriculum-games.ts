/**
 * Class-level Arcade catalog. Every class band gets the same 12 curriculum
 * games, but the question banks and difficulty are matched to the band.
 * Client-safe: no Prisma or server imports.
 */

import type { GameTypeKey } from "@/lib/games";

export const GAME_SUBJECTS = ["MATHS", "SCIENCE", "ENGLISH"] as const;
export type GameSubject = (typeof GAME_SUBJECTS)[number];

export type CurriculumGameKind = "QUIZ" | "SPELLING" | "MEMORY";

export const SUBJECT_META: Record<
  GameSubject,
  { label: string; emoji: string; tint: string; badgeClass: string }
> = {
  MATHS: {
    label: "Mathematics",
    emoji: "🔢",
    tint: "bg-sky/20",
    badgeClass: "bg-sky text-ink",
  },
  SCIENCE: {
    label: "Science",
    emoji: "🔬",
    tint: "bg-grape/10",
    badgeClass: "bg-grape text-white",
  },
  ENGLISH: {
    label: "English",
    emoji: "📖",
    tint: "bg-mint/15",
    badgeClass: "bg-mint text-white",
  },
};

export type CurriculumGame = {
  slug: string;
  subject: GameSubject;
  kind: CurriculumGameKind;
  gameType: Extract<GameTypeKey, "CLASS_QUIZ" | "CLASS_SPELLING" | "CLASS_MEMORY">;
  topic: string;
  title: string;
  emoji: string;
  tagline: string;
  description: string;
};

export const CURRICULUM_GAMES: readonly CurriculumGame[] = [
  /* Mathematics — covers number sense, operations, fractions/percent,
     shapes/measurement/data/algebra and band-scaled memory matching. */
  {
    slug: "maths-number-sense",
    subject: "MATHS",
    kind: "QUIZ",
    gameType: "CLASS_QUIZ",
    topic: "number-sense",
    title: "Number Quest",
    emoji: "🔢",
    tagline: "Counting, place value and patterns",
    description: "Count, compare, round and spot number patterns for your class.",
  },
  {
    slug: "maths-operations",
    subject: "MATHS",
    kind: "QUIZ",
    gameType: "CLASS_QUIZ",
    topic: "operations",
    title: "Sum Sprint",
    emoji: "➕",
    tagline: "Add, subtract, multiply and divide",
    description: "Solve number sentences and Ghanaian money word problems.",
  },
  {
    slug: "maths-fractions-percent",
    subject: "MATHS",
    kind: "QUIZ",
    gameType: "CLASS_QUIZ",
    topic: "fractions-percent",
    title: "Fraction Factory",
    emoji: "🍰",
    tagline: "Fractions, decimals, ratios and percentages",
    description: "Share fairly, convert decimals and work out discounts and ratios.",
  },
  {
    slug: "maths-shapes-measure",
    subject: "MATHS",
    kind: "QUIZ",
    gameType: "CLASS_QUIZ",
    topic: "shapes-measure",
    title: "Shape & Measure Lab",
    emoji: "📐",
    tagline: "Shapes, time, money, area and data",
    description: "Measure length, perimeter, area, time, angles and read charts.",
  },
  {
    slug: "maths-memory",
    subject: "MATHS",
    kind: "MEMORY",
    gameType: "CLASS_MEMORY",
    topic: "memory",
    title: "Maths Match-Up",
    emoji: "🃏",
    tagline: "Flip and pair problems with answers",
    description: "A class-level memory board of sums and answers. Fewer moves = more XP!",
  },

  /* Science — living things, matter/energy, earth/space and agriculture/
     basic technology (including technical drawing and computing). */
  {
    slug: "science-living-things",
    subject: "SCIENCE",
    kind: "QUIZ",
    gameType: "CLASS_QUIZ",
    topic: "living-things",
    title: "Living World",
    emoji: "🌱",
    tagline: "Plants, animals and the human body",
    description: "Explore plant parts, food chains, body systems and healthy living.",
  },
  {
    slug: "science-matter-energy",
    subject: "SCIENCE",
    kind: "QUIZ",
    gameType: "CLASS_QUIZ",
    topic: "matter-energy",
    title: "Matter & Energy",
    emoji: "⚡",
    tagline: "States of matter, forces and electricity",
    description: "Investigate solids, magnets, simple machines, light, sound and circuits.",
  },
  {
    slug: "science-earth-space",
    subject: "SCIENCE",
    kind: "QUIZ",
    gameType: "CLASS_QUIZ",
    topic: "earth-space",
    title: "Earth & Sky",
    emoji: "🌍",
    tagline: "Weather, environment and space",
    description: "Follow the water cycle, protect our environment and tour the solar system.",
  },
  {
    slug: "science-agric-tech",
    subject: "SCIENCE",
    kind: "QUIZ",
    gameType: "CLASS_QUIZ",
    topic: "agric-tech",
    title: "Farm & Workshop",
    emoji: "🛠️",
    tagline: "Agriculture, technical drawing and computing",
    description: "Crops, soil care, tools, technical drawing lines and safe computing.",
  },

  /* English — spelling, vocabulary, grammar and reading comprehension. */
  {
    slug: "english-spelling",
    subject: "ENGLISH",
    kind: "SPELLING",
    gameType: "CLASS_SPELLING",
    topic: "spelling",
    title: "Word Builder",
    emoji: "✍️",
    tagline: "Spell words from clues",
    description: "Read each clue and tap the letters in order to build five words.",
  },
  {
    slug: "english-vocabulary",
    subject: "ENGLISH",
    kind: "QUIZ",
    gameType: "CLASS_QUIZ",
    topic: "vocabulary",
    title: "Word Treasure",
    emoji: "📚",
    tagline: "Meanings, opposites and word families",
    description: "Grow your vocabulary with synonyms, antonyms and everyday words.",
  },
  {
    slug: "english-grammar",
    subject: "ENGLISH",
    kind: "QUIZ",
    gameType: "CLASS_QUIZ",
    topic: "grammar",
    title: "Grammar Gym",
    emoji: "✏️",
    tagline: "Tenses, parts of speech and punctuation",
    description: "Strengthen sentences, agreement, punctuation and tenses.",
  },
  {
    slug: "english-comprehension",
    subject: "ENGLISH",
    kind: "QUIZ",
    gameType: "CLASS_QUIZ",
    topic: "comprehension",
    title: "Story Detective",
    emoji: "🔎",
    tagline: "Read a short passage and answer",
    description: "Practise reading with short Ghanaian stories and questions.",
  },
];

export function findCurriculumGame(slug: string): CurriculumGame | null {
  return CURRICULUM_GAMES.find((game) => game.slug === slug) ?? null;
}

export function curriculumGamesForBand(): readonly CurriculumGame[] {
  return CURRICULUM_GAMES;
}

export function curriculumGamesBySubject(): Record<GameSubject, readonly CurriculumGame[]> {
  const games = curriculumGamesForBand();
  return {
    MATHS: games.filter((game) => game.subject === "MATHS"),
    SCIENCE: games.filter((game) => game.subject === "SCIENCE"),
    ENGLISH: games.filter((game) => game.subject === "ENGLISH"),
  };
}

export function curriculumHref(slug: string, level?: string): string {
  const base = `/learning/games/play/${slug}`;
  return level ? `${base}?level=${encodeURIComponent(level)}` : base;
}
