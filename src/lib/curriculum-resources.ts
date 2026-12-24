/**
 * GES Standard-Based Curriculum (NaCCA) resource framework for basic schools.
 *
 * Covers KG 1 → JHS 3 across the six national subject areas used by Jokpe
 * EduTrk. Client-safe: no Prisma or server imports. Like the Arcade catalog,
 * content lives in code so learners can use it offline without extra DB rows.
 *
 * Religious & Moral Education is intentionally excluded; Science is the
 * umbrella for Agric, Technical Drawing and other science-related branches.
 */

export const BASIC_BANDS = ["KG", "LOWER_PRIMARY", "UPPER_PRIMARY", "JHS"] as const;
export type BasicBand = (typeof BASIC_BANDS)[number];

export const BASIC_LEVELS = [
  "KG 1", "KG 2",
  "Basic 1", "Basic 2", "Basic 3",
  "Basic 4", "Basic 5", "Basic 6",
  "JHS 1", "JHS 2", "JHS 3",
] as const;
export type BasicLevel = (typeof BASIC_LEVELS)[number];

export const BASIC_LEVEL_BAND: Record<BasicLevel, BasicBand> = {
  "KG 1": "KG", "KG 2": "KG",
  "Basic 1": "LOWER_PRIMARY", "Basic 2": "LOWER_PRIMARY", "Basic 3": "LOWER_PRIMARY",
  "Basic 4": "UPPER_PRIMARY", "Basic 5": "UPPER_PRIMARY", "Basic 6": "UPPER_PRIMARY",
  "JHS 1": "JHS", "JHS 2": "JHS", "JHS 3": "JHS",
};

export const BASIC_BAND_META: Record<
  BasicBand,
  { label: string; emoji: string; description: string; levels: readonly BasicLevel[] }
> = {
  KG: {
    label: "Kindergarten",
    emoji: "🧸",
    description: "Oral language, phonics, play-based numeracy and discovering our world.",
    levels: ["KG 1", "KG 2"],
  },
  LOWER_PRIMARY: {
    label: "Lower Primary",
    emoji: "✏️",
    description: "Basic 1–3 reading, number work, our community, nature and first ICT skills.",
    levels: ["Basic 1", "Basic 2", "Basic 3"],
  },
  UPPER_PRIMARY: {
    label: "Upper Primary",
    emoji: "📗",
    description: "Basic 4–6 comprehension, fractions, Ghana's history, science and computing.",
    levels: ["Basic 4", "Basic 5", "Basic 6"],
  },
  JHS: {
    label: "Junior High",
    emoji: "📘",
    description: "JHS 1–3 algebra, science investigations, citizenship, history and ICT.",
    levels: ["JHS 1", "JHS 2", "JHS 3"],
  },
};

export const RESOURCE_SUBJECTS = [
  "ENGLISH", "MATHS", "SCIENCE", "HISTORY", "SOCIAL_STUDIES", "COMPUTING",
] as const;
export type ResourceSubject = (typeof RESOURCE_SUBJECTS)[number];

export const RESOURCE_SUBJECT_META: Record<
  ResourceSubject,
  { label: string; emoji: string; gesArea: string; badgeClass: string; tint: string }
> = {
  ENGLISH: {
    label: "English",
    emoji: "📖",
    gesArea: "Language & Literacy",
    badgeClass: "bg-mint text-ink",
    tint: "bg-mint/20",
  },
  MATHS: {
    label: "Mathematics",
    emoji: "🔢",
    gesArea: "Numeracy",
    badgeClass: "bg-sky text-ink",
    tint: "bg-sky/20",
  },
  SCIENCE: {
    label: "Science",
    emoji: "🔬",
    gesArea: "Environmental Studies & Science (incl. Agric & Technical)",
    badgeClass: "bg-grape text-white",
    tint: "bg-grape/10",
  },
  HISTORY: {
    label: "History",
    emoji: "🏛️",
    gesArea: "Our Heritage & History",
    badgeClass: "bg-sunshine text-ink",
    tint: "bg-sunshine/30",
  },
  SOCIAL_STUDIES: {
    label: "Social Studies",
    emoji: "🌍",
    gesArea: "Civic Education & Social Studies",
    badgeClass: "bg-bubblegum text-ink",
    tint: "bg-bubblegum/20",
  },
  COMPUTING: {
    label: "Computing",
    emoji: "💻",
    gesArea: "ICT & Computing",
    badgeClass: "bg-ink text-white",
    tint: "bg-cream",
  },
};

export const TOPICS_PER_SUBJECT: Record<ResourceSubject, number> = {
  ENGLISH: 3,
  MATHS: 3,
  SCIENCE: 4,
  HISTORY: 3,
  SOCIAL_STUDIES: 3,
  COMPUTING: 3,
};
export const RESOURCES_PER_LEVEL = 19;

export type CurriculumNote = {
  heading: string;
  body: string;
  points?: readonly string[];
};

export type CurriculumQuizQuestion = {
  id: string;
  prompt: string;
  options: readonly string[];
  answerIndex: number;
  explanation: string;
};

export type CurriculumResource = {
  slug: string;
  level: BasicLevel;
  band: BasicBand;
  subject: ResourceSubject;
  strand: string;
  title: string;
  emoji: string;
  summary: string;
  objectives: readonly string[];
  notes: readonly CurriculumNote[];
  keyTerms: readonly (readonly [string, string])[];
  activity: { title: string; materials: string; steps: readonly string[] };
  questions: readonly CurriculumQuizQuestion[];
};

export function isBasicLevel(value: string): value is BasicLevel {
  return (BASIC_LEVELS as readonly string[]).includes(value);
}

/** Map any SchoolClass.level or class name onto the closest basic-school level. */
export function curriculumLevelForClassLevel(level: string | null | undefined): BasicLevel {
  const clean = (level ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  const exact = BASIC_LEVELS.find((item) => item.toLowerCase() === clean);
  if (exact) return exact;

  const numberMatch = clean.match(/(\d+)/);
  const number = numberMatch ? Number(numberMatch[1]) : null;

  if (/^(kg|kinder|nursery|pre|creche)/.test(clean)) {
    return number === 2 ? "KG 2" : "KG 1";
  }
  if (/^(jhs|jss|junior)/.test(clean)) {
    return number && number >= 1 && number <= 3 ? (`JHS ${number}` as BasicLevel) : "JHS 1";
  }
  if (/^(shs|sss|senior)/.test(clean)) {
    // Basic-school library is the closest match for senior secondary classes.
    return "JHS 3";
  }
  if (/basic|primary|grade|class/.test(clean) || (number !== null && number <= 6)) {
    const grade = number ?? 1;
    if (grade <= 1) return "Basic 1";
    if (grade >= 6) return "Basic 6";
    return `Basic ${grade}` as BasicLevel;
  }
  return "Basic 1";
}

export function curriculumHref(slug: string, level: BasicLevel): string {
  return `/learning/resources/lesson/${slug}?level=${encodeURIComponent(level)}`;
}

export function handoutHref(slug: string, level: BasicLevel): string {
  return `/api/curriculum/handout?slug=${encodeURIComponent(slug)}&level=${encodeURIComponent(level)}`;
}

export function levelSlug(level: BasicLevel): string {
  return level.toLowerCase().replace(/\s+/g, "-");
}
