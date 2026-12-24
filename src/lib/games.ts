/**
 * Client-safe arcade rules: game labels, XP maths, levels, badges and avatars.
 *
 * No Prisma or server imports live here, so the game components and the server
 * actions share exactly the same scoring rules.
 */

export const GAME_TYPES = [
  "DAILY_QUIZ",
  "MEMORY_MATHS",
  "SPELLING_BEE",
  "SCIENCE_TRIVIA",
  "CLASS_QUIZ",
  "CLASS_SPELLING",
  "CLASS_MEMORY",
] as const;

export type GameTypeKey = (typeof GAME_TYPES)[number];

export type GameMeta = {
  label: string;
  emoji: string;
  tagline: string;
  description: string;
  href: string;
  /** Soft tint used on the big arcade card. */
  tint: string;
  /** Solid bright colour for buttons and progress bars. */
  solid: string;
  /** Text colour that sits safely on the solid colour. */
  onSolid: string;
};

export const GAME_META: Record<GameTypeKey, GameMeta> = {
  DAILY_QUIZ: {
    label: "Daily Quiz",
    emoji: "☀️",
    tagline: "A fresh quiz every day",
    description: "Five quick questions from Maths, English and Science. Come back tomorrow for a new set!",
    href: "/learning/games/daily",
    tint: "bg-tangerine/15",
    solid: "bg-tangerine",
    onSolid: "text-ink",
  },
  MEMORY_MATHS: {
    label: "Maths Memory",
    emoji: "🧠",
    tagline: "Match sums and answers",
    description: "Flip the cards and pair each Maths sum with its answer. Fewer moves means more XP!",
    href: "/learning/games/memory",
    tint: "bg-sky/20",
    solid: "bg-sky",
    onSolid: "text-ink",
  },
  SPELLING_BEE: {
    label: "Spelling Bee",
    emoji: "🐝",
    tagline: "Build the word, letter by letter",
    description: "Read the clue, then tap the letters in the right order. Buzz like a busy bee!",
    href: "/learning/games/spelling",
    tint: "bg-mint/15",
    solid: "bg-mint",
    onSolid: "text-white",
  },
  SCIENCE_TRIVIA: {
    label: "Science Trivia",
    emoji: "🔬",
    tagline: "How much do you know?",
    description: "Fun questions about plants, animals, water and the human body. Be a science explorer!",
    href: "/learning/games/science",
    tint: "bg-grape/10",
    solid: "bg-grape",
    onSolid: "text-white",
  },
  CLASS_QUIZ: {
    label: "Class Challenge",
    emoji: "📚",
    tagline: "Topic practice for your class",
    description: "Mathematics, Science and English questions matched to your class level.",
    href: "/learning/games",
    tint: "bg-sky/20",
    solid: "bg-sky",
    onSolid: "text-ink",
  },
  CLASS_SPELLING: {
    label: "Class Spelling",
    emoji: "✍️",
    tagline: "Spell words for your class",
    description: "Build five English words matched to your class level, letter by letter.",
    href: "/learning/games",
    tint: "bg-mint/15",
    solid: "bg-mint",
    onSolid: "text-white",
  },
  CLASS_MEMORY: {
    label: "Class Memory",
    emoji: "🃏",
    tagline: "Match problems with answers",
    description: "Flip the cards and pair each Maths problem with its answer for your class level.",
    href: "/learning/games",
    tint: "bg-sunshine/20",
    solid: "bg-sunshine",
    onSolid: "text-ink",
  },
};

export function isGameType(value: string): value is GameTypeKey {
  return (GAME_TYPES as readonly string[]).includes(value);
}

/** Every game's fixed round length and maximum XP. */
export const GAME_LIMITS: Record<GameTypeKey, { total: number; maxXp: number }> = {
  DAILY_QUIZ: { total: 5, maxXp: 60 },
  MEMORY_MATHS: { total: 8, maxXp: 70 },
  SPELLING_BEE: { total: 5, maxXp: 70 },
  SCIENCE_TRIVIA: { total: 5, maxXp: 60 },
  CLASS_QUIZ: { total: 5, maxXp: 60 },
  CLASS_SPELLING: { total: 5, maxXp: 70 },
  CLASS_MEMORY: { total: 8, maxXp: 70 },
};

export type GameResultInput = {
  correct: number;
  total: number;
  moves?: number;
};

export type GameResult = {
  correct: number;
  total: number;
  moves: number;
  xp: number;
};

/** What the server sends back after saving a round. */
export type GameReward = {
  ok: boolean;
  xp: number;
  totalXp: number;
  streak: number;
  newBadges: string[];
  newAvatars: string[];
  level: number;
};

export type GameProfileSummary = {
  xp: number;
  avatar: string;
  badgeIds: string[];
  badges: BadgeMeta[];
  streak: number;
  plays: number;
  level: number;
  levelTitle: string;
  progress: number;
  nextXp: number | null;
};

export type TopLearner = {
  rank: number;
  userId: string;
  name: string;
  avatar: string;
  xp: number;
  streak: number;
  className: string | null;
};

export type DailyLeader = {
  rank: number;
  userId: string;
  name: string;
  avatar: string;
  points: number;
  correct: number;
  total: number;
};

export type GameLeaderboards = {
  top: TopLearner[];
  daily: DailyLeader[];
};

function whole(value: number | undefined, fallback = 0): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.floor(value));
}

/**
 * Recomputes a round from raw performance. The server calls this so a forged
 * browser score can never award more XP than the game's real maximum.
 */
export function calculateGameResult(
  game: GameTypeKey,
  input: GameResultInput
): GameResult {
  const limits = GAME_LIMITS[game];
  const total = Math.min(whole(input.total), limits.total);
  const correct = Math.min(whole(input.correct), total);
  const moves = Math.min(whole(input.moves), 999);

  let xp = 0;
  if (total > 0) {
    switch (game) {
      case "DAILY_QUIZ":
        xp = correct * 10 + (correct === total ? 10 : 0);
        break;
      case "SCIENCE_TRIVIA":
      case "CLASS_QUIZ":
        xp = correct * 10 + (correct === total ? 10 : 0);
        break;
      case "SPELLING_BEE":
      case "CLASS_SPELLING":
        xp = correct * 12 + (correct === total ? 10 : 0);
        break;
      case "MEMORY_MATHS":
      case "CLASS_MEMORY":
        xp =
          correct === total
            ? Math.max(20, 70 - Math.max(0, moves - limits.total) * 4)
            : correct * 5;
        break;
    }
  }

  return { correct, total, moves, xp: Math.min(limits.maxXp, Math.max(0, xp)) };
}

/* ------------------------------------------------------------------ */
/* Levels                                                              */
/* ------------------------------------------------------------------ */

export type GameLevel = {
  level: number;
  title: string;
  minXp: number;
};

export const GAME_LEVELS: GameLevel[] = [
  { level: 1, title: "Little Sprout", minXp: 0 },
  { level: 2, title: "Bright Spark", minXp: 60 },
  { level: 3, title: "Quiz Explorer", minXp: 150 },
  { level: 4, title: "Game Champion", minXp: 300 },
  { level: 5, title: "Jokpe Hero", minXp: 500 },
  { level: 6, title: "Golden Legend", minXp: 800 },
  { level: 7, title: "Mega Star", minXp: 1200 },
];

export function levelFor(xp: number): {
  current: GameLevel;
  next: GameLevel | null;
  progress: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const current =
    [...GAME_LEVELS].reverse().find((level) => safeXp >= level.minXp) ?? GAME_LEVELS[0];
  const next = GAME_LEVELS.find((level) => level.minXp > safeXp) ?? null;
  const span = next ? next.minXp - current.minXp : 1;
  const progress = next
    ? Math.min(100, Math.max(0, Math.round(((safeXp - current.minXp) / span) * 100)))
    : 100;
  return { current, next, progress };
}

/* ------------------------------------------------------------------ */
/* Avatars                                                             */
/* ------------------------------------------------------------------ */

export type GameAvatar = {
  emoji: string;
  label: string;
  xp: number;
};

export const AVATARS: GameAvatar[] = [
  { emoji: "🐣", label: "Baby Chick", xp: 0 },
  { emoji: "🐱", label: "Curious Kitten", xp: 40 },
  { emoji: "🐶", label: "Happy Puppy", xp: 90 },
  { emoji: "🦊", label: "Clever Fox", xp: 160 },
  { emoji: "🐼", label: "Calm Panda", xp: 250 },
  { emoji: "🐯", label: "Brave Tiger", xp: 380 },
  { emoji: "🦁", label: "Lion Leader", xp: 550 },
  { emoji: "🚀", label: "Rocket Star", xp: 800 },
  { emoji: "🐲", label: "Golden Dragon", xp: 1200 },
];

export const DEFAULT_AVATAR = AVATARS[0].emoji;

export function isAvatar(emoji: string): boolean {
  return AVATARS.some((avatar) => avatar.emoji === emoji);
}

export function unlockedAvatars(xp: number): GameAvatar[] {
  return AVATARS.filter((avatar) => avatar.xp <= xp);
}

export function avatarFor(emoji: string | null | undefined): GameAvatar {
  return AVATARS.find((avatar) => avatar.emoji === emoji) ?? AVATARS[0];
}

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */

export type GameStats = {
  xp: number;
  streak: number;
  plays: number;
  perfectGames: number;
  dailyPerfect: boolean;
  memoryPerfect: boolean;
  spellingPerfect: boolean;
  sciencePerfect: boolean;
  mathsPerfect: boolean;
  englishPerfect: boolean;
};

export type BadgeMeta = {
  id: string;
  emoji: string;
  label: string;
  description: string;
};

type BadgeDefinition = BadgeMeta & { check: (stats: GameStats) => boolean };

export const BADGES: BadgeDefinition[] = [
  {
    id: "first-steps",
    emoji: "🌟",
    label: "First Steps",
    description: "Finish your first game",
    check: (stats) => stats.plays >= 1,
  },
  {
    id: "daily-star",
    emoji: "☀️",
    label: "Daily Star",
    description: "Get every Daily Quiz question right",
    check: (stats) => stats.dailyPerfect,
  },
  {
    id: "memory-master",
    emoji: "🧠",
    label: "Memory Master",
    description: "Clear the Maths memory board",
    check: (stats) => stats.memoryPerfect,
  },
  {
    id: "spelling-star",
    emoji: "🐝",
    label: "Spelling Star",
    description: "Spell every word correctly",
    check: (stats) => stats.spellingPerfect,
  },
  {
    id: "science-explorer",
    emoji: "🔬",
    label: "Science Explorer",
    description: "Get every Science question right",
    check: (stats) => stats.sciencePerfect,
  },
  {
    id: "maths-whiz",
    emoji: "🔢",
    label: "Maths Whiz",
    description: "Get every Maths challenge right",
    check: (stats) => stats.mathsPerfect,
  },
  {
    id: "word-wizard",
    emoji: "📖",
    label: "Word Wizard",
    description: "Get every English challenge right",
    check: (stats) => stats.englishPerfect,
  },
  {
    id: "on-fire",
    emoji: "🔥",
    label: "On Fire",
    description: "Play games 3 days in a row",
    check: (stats) => stats.streak >= 3,
  },
  {
    id: "rising-star",
    emoji: "🚀",
    label: "Rising Star",
    description: "Earn 150 XP",
    check: (stats) => stats.xp >= 150,
  },
  {
    id: "perfect-five",
    emoji: "🏆",
    label: "Perfect Five",
    description: "Finish 5 perfect games",
    check: (stats) => stats.perfectGames >= 5,
  },
  {
    id: "jokpe-champion",
    emoji: "👑",
    label: "Jokpe Champion",
    description: "Earn 500 XP",
    check: (stats) => stats.xp >= 500,
  },
];

export function badgeIdsFor(stats: GameStats): string[] {
  return BADGES.filter((badge) => badge.check(stats)).map((badge) => badge.id);
}

export function badgeMeta(id: string): BadgeMeta | null {
  const found = BADGES.find((badge) => badge.id === id);
  if (!found) return null;
  return { id: found.id, emoji: found.emoji, label: found.label, description: found.description };
}

export function badgesForIds(ids: string[]): BadgeMeta[] {
  return ids
    .map((id) => badgeMeta(id))
    .filter((badge): badge is BadgeMeta => Boolean(badge));
}

/* ------------------------------------------------------------------ */
/* Daily helpers                                                       */
/* ------------------------------------------------------------------ */

/** The UTC calendar day used by the daily quiz and the streak. */
export function dayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function nextStreak(
  lastPlayedAt: Date | null | undefined,
  currentStreak: number,
  now: Date = new Date()
): number {
  if (!lastPlayedAt) return 1;
  const last = dayKey(lastPlayedAt);
  const today = dayKey(now);
  if (last === today) return Math.max(1, currentStreak);
  const yesterday = dayKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  if (last === yesterday) return Math.max(1, currentStreak) + 1;
  return 1;
}

/** A child-safe display name: first name plus the initial of the surname. */
export function displayName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Learner";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}
