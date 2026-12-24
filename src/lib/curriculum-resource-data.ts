/**
 * Builds GES Standard-Based Curriculum resources for any basic-school class.
 *
 * Like the Arcade content banks, resources are generated from code so they work
 * offline and are available immediately for every learner without DB seeding.
 * Client-safe: no Prisma or server imports.
 */

import {
  BASIC_BANDS, BASIC_BAND_META, BASIC_LEVELS, BASIC_LEVEL_BAND,
  RESOURCE_SUBJECTS, RESOURCE_SUBJECT_META, RESOURCES_PER_LEVEL,
  type BasicBand, type BasicLevel, type CurriculumQuizQuestion,
  type CurriculumResource, type ResourceSubject,
} from "@/lib/curriculum-resources";
import type { LessonBank, QuizSeed } from "@/lib/curriculum-lesson-types";
import { mathsQuestionsForLevel, shuffle } from "@/lib/curriculum-maths";
import { KG_LESSONS } from "@/lib/curriculum-lesson-banks/kg";
import { LOWER_PRIMARY_LESSONS } from "@/lib/curriculum-lesson-banks/lower";
import { UPPER_PRIMARY_LESSONS } from "@/lib/curriculum-lesson-banks/upper";
import { JHS_LESSONS } from "@/lib/curriculum-lesson-banks/jhs";

export const LESSON_BANKS: Record<BasicBand, LessonBank> = {
  KG: KG_LESSONS,
  LOWER_PRIMARY: LOWER_PRIMARY_LESSONS,
  UPPER_PRIMARY: UPPER_PRIMARY_LESSONS,
  JHS: JHS_LESSONS,
};

export type CurriculumTopic = {
  slug: string;
  subject: ResourceSubject;
  emoji: string;
};

/** Stable topic slugs shared by every class level (19 topics per level). */
export const CURRICULUM_TOPICS: readonly CurriculumTopic[] = KG_LESSONS.map((seed) => ({
  slug: seed.slug,
  subject: seed.subject,
  emoji: seed.emoji,
}));

export const CURRICULUM_RESOURCE_COUNT = BASIC_LEVELS.length * RESOURCES_PER_LEVEL;

/** Deterministic PRNG so a class level always gets the same question order. */
function seededRandom(key: string): () => number {
  let state = 2166136261;
  for (let i = 0; i < key.length; i++) {
    state ^= key.charCodeAt(i);
    state = Math.imul(state, 16777619) >>> 0;
  }
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

const LETTERS = ["A", "B", "C", "D"] as const;

function questionsFromSeeds(
  seeds: readonly QuizSeed[],
  prefix: string,
  random: () => number,
): CurriculumQuizQuestion[] {
  return seeds.map(([prompt, answer, ...rest], index) => {
    const distractors = rest.slice(0, 3);
    const explanation = rest[3] ?? "";
    if (distractors.length !== 3 || distractors.includes(answer)) {
      throw new Error(`Invalid curriculum question: ${prefix}-q${index + 1}`);
    }
    const options = shuffle([answer, ...distractors], random);
    return {
      id: `${prefix}-q${index + 1}`,
      prompt,
      options,
      answerIndex: options.indexOf(answer),
      explanation,
    };
  });
}

export function buildCurriculumResource(
  slug: string,
  level: BasicLevel,
): CurriculumResource | null {
  const band = BASIC_LEVEL_BAND[level];
  const seed = LESSON_BANKS[band].find((item) => item.slug === slug);
  if (!seed) return null;

  const random = seededRandom(`${level}|${slug}`);
  const quizSeeds =
    seed.subject === "MATHS"
      ? mathsQuestionsForLevel(level, slug, random)
      : seed.quiz;
  const questions = questionsFromSeeds(quizSeeds, `${level}-${slug}`, random);

  return {
    slug: seed.slug,
    level,
    band,
    subject: seed.subject,
    strand: seed.strand,
    title: seed.title,
    emoji: seed.emoji,
    summary: seed.summary,
    objectives: seed.objectives,
    notes: seed.notes,
    keyTerms: seed.keyTerms,
    activity: seed.activity,
    questions,
  };
}

export function resourcesForLevel(level: BasicLevel): readonly CurriculumResource[] {
  return CURRICULUM_TOPICS
    .map((topic) => buildCurriculumResource(topic.slug, level))
    .filter((resource): resource is CurriculumResource => Boolean(resource));
}

export function resourcesForLevelAndSubject(
  level: BasicLevel,
  subject: ResourceSubject,
): readonly CurriculumResource[] {
  return resourcesForLevel(level).filter((resource) => resource.subject === subject);
}

export function findCurriculumResource(
  slug: string,
  level: BasicLevel,
): CurriculumResource | null {
  return buildCurriculumResource(slug, level);
}

export function basicBandDescription(band: BasicBand): string {
  return BASIC_BAND_META[band].description;
}

export function isResourceSubject(value: string): value is ResourceSubject {
  return (RESOURCE_SUBJECTS as readonly string[]).includes(value);
}

/** Offline-friendly plain-text handout learners can save or print. */
export function formatCurriculumHandout(resource: CurriculumResource): string {
  const subject = RESOURCE_SUBJECT_META[resource.subject];
  const lines: string[] = [
    "============================================================",
    "JOKPE EDUTRK · GES STANDARD-BASED CURRICULUM (BASIC SCHOOL)",
    "============================================================",
    `${resource.emoji} ${resource.title}`,
    `Class: ${resource.level} (${BASIC_BAND_META[resource.band].label})`,
    `Subject: ${subject.label} · GES Strand: ${resource.strand}`,
    "",
    `Summary: ${resource.summary}`,
    "",
    "LEARNING OBJECTIVES",
    ...resource.objectives.map((item) => `  - ${item}`),
    "",
    "LESSON NOTES",
  ];

  for (const note of resource.notes) {
    lines.push("", note.heading, note.body);
    if (note.points?.length) lines.push(...note.points.map((point) => `  • ${point}`));
  }

  lines.push("", "KEY TERMS");
  for (const [term, meaning] of resource.keyTerms) {
    lines.push(`  ${term}: ${meaning}`);
  }

  lines.push(
    "",
    "HANDS-ON ACTIVITY",
    `${resource.activity.title}`,
    `Materials: ${resource.activity.materials}`,
    ...resource.activity.steps.map((step, index) => `  ${index + 1}. ${step}`),
    "",
    "PRACTICE QUIZ",
  );

  resource.questions.forEach((question, index) => {
    lines.push(`${index + 1}. ${question.prompt}`);
    question.options.forEach((option, optionIndex) => {
      lines.push(`   ${LETTERS[optionIndex]}. ${option}`);
    });
  });

  lines.push("", "ANSWERS & EXPLANATIONS");
  resource.questions.forEach((question, index) => {
    const letter = LETTERS[question.answerIndex];
    lines.push(
      `${index + 1}. ${letter}. ${question.options[question.answerIndex]}`,
      `   ${question.explanation}`,
    );
  });

  lines.push(
    "",
    "------------------------------------------------------------",
    "Free core learning resource · Jokpe EduTrk · Ghana",
    "Practice more games in The Jokpe Arcade (Student Pass).",
  );
  return lines.join("\n");
}

export { BASIC_BANDS, BASIC_LEVELS };
