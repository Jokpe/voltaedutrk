/** Shared seed shape for the GES curriculum lesson banks. Client-safe. */

import type { ResourceSubject } from "@/lib/curriculum-resources";

/** [prompt, correct answer, distractor 1, distractor 2, distractor 3, explanation] */
export type QuizSeed = readonly [
  string, string, string, string, string, string,
];

export type LessonSeed = {
  slug: string;
  subject: ResourceSubject;
  title: string;
  emoji: string;
  strand: string;
  summary: string;
  objectives: readonly [string, string];
  notes: readonly {
    heading: string;
    body: string;
    points?: readonly string[];
  }[];
  keyTerms: readonly (readonly [string, string])[];
  activity: {
    title: string;
    materials: string;
    steps: readonly string[];
  };
  /** Five band-level questions; Mathematics gets level-specific generated ones. */
  quiz: readonly QuizSeed[];
};

export type LessonBank = readonly LessonSeed[];
