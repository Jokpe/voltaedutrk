"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { submitGamePlay } from "@/app/actions";
import { GameResultPanel } from "@/components/games/GameResultPanel";
import type { GameSubject } from "@/lib/curriculum-games";
import type { ChoiceQuestion } from "@/lib/game-data";
import type { GameReward } from "@/lib/games";

const LETTERS = ["A", "B", "C", "D"] as const;
const ACCENTS = {
  tangerine: { solid: "bg-tangerine", soft: "bg-tangerine/15", badgeText: "text-white" },
  grape: { solid: "bg-grape", soft: "bg-grape/10", badgeText: "text-white" },
  sky: { solid: "bg-sky", soft: "bg-sky/20", badgeText: "text-ink" },
  mint: { solid: "bg-mint", soft: "bg-mint/15", badgeText: "text-white" },
  sunshine: { solid: "bg-sunshine", soft: "bg-sunshine/20", badgeText: "text-ink" },
} as const;

export function ChoiceGame({
  game,
  questions,
  accent,
  subject,
}: {
  game: "DAILY_QUIZ" | "SCIENCE_TRIVIA" | "CLASS_QUIZ";
  questions: ChoiceQuestion[];
  accent: keyof typeof ACCENTS;
  subject?: GameSubject;
}) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [finished, setFinished] = useState(false);
  const [reward, setReward] = useState<GameReward | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const question = questions[index];
  const total = questions.length;
  const { solid: accentSolid, soft: accentSoft, badgeText: accentText } = ACCENTS[accent];

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function finish(correctCount: number) {
    setFinished(true);
    setSubmitting(true);
    setError("");
    try {
      const data = new FormData();
      data.set("game", game);
      data.set("correct", String(correctCount));
      data.set("total", String(total));
      if (subject) data.set("subject", subject);
      const result = await submitGamePlay(data);
      setReward(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your score.");
    } finally {
      setSubmitting(false);
    }
  }

  function choose(optionIndex: number) {
    if (selected !== null || finished || !question) return;
    setSelected(optionIndex);
    const isRight = optionIndex === question.answerIndex;
    const nextCorrect = correct + (isRight ? 1 : 0);
    if (isRight) setCorrect(nextCorrect);

    timer.current = setTimeout(() => {
      if (index + 1 >= total) {
        void finish(nextCorrect);
      } else {
        setIndex((current) => current + 1);
        setSelected(null);
      }
    }, 900);
  }

  function replay() {
    if (timer.current) clearTimeout(timer.current);
    setIndex(0);
    setSelected(null);
    setCorrect(0);
    setFinished(false);
    setReward(null);
    setSubmitting(false);
    setError("");
  }

  if (finished) {
    return (
      <GameResultPanel
        correct={correct}
        total={total}
        reward={reward}
        submitting={submitting}
        error={error}
        onReplay={game === "DAILY_QUIZ" ? undefined : replay}
      />
    );
  }

  if (!question) return null;

  const progress = Math.round(((index + (selected !== null ? 1 : 0)) / total) * 100);

  return (
    <section className="rounded-blob border-[3px] border-ink/10 bg-white p-4 shadow-soft sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-black text-ink/60">
          Question {index + 1} of {total}
        </p>
        <p className="rounded-full bg-sunshine px-3 py-1 text-xs font-black text-ink">⭐ {correct} correct</p>
      </div>

      <div className="mt-3 h-3 overflow-hidden rounded-full bg-ink/10">
        <motion.div
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.3 }}
          className={`h-full rounded-full ${accentSolid}`}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={index}
          initial={{ opacity: 0, x: 36 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -36 }}
          transition={{ duration: 0.22 }}
          className="mt-5"
        >
          <div className={`rounded-3xl ${accentSoft} p-5 text-center`}>
            <span className="text-5xl" aria-hidden>{question.emoji}</span>
            {question.passage && (
              <p className="mx-auto mt-3 max-w-2xl rounded-2xl bg-white/80 p-3 text-left text-sm font-semibold leading-relaxed text-ink/80">
                {question.passage}
              </p>
            )}
            <h2 className="mt-3 text-xl font-black leading-snug text-ink sm:text-2xl">{question.prompt}</h2>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {question.options.map((option, optionIndex) => {
              const isAnswer = optionIndex === question.answerIndex;
              const isPicked = selected === optionIndex;
              const reveal = selected !== null;
              const tone = !reveal
                ? "border-ink/10 bg-white hover:-translate-y-0.5 hover:bg-cream"
                : isAnswer
                  ? "border-mint bg-mint/20"
                  : isPicked
                    ? "border-bubblegum bg-bubblegum/20"
                    : "border-ink/5 bg-white opacity-55";
              return (
                <motion.button
                  key={`${index}-${optionIndex}`}
                  type="button"
                  onClick={() => choose(optionIndex)}
                  disabled={selected !== null}
                  whileTap={{ scale: 0.97 }}
                  className={`flex min-h-16 items-center gap-3 rounded-2xl border-[3px] px-4 py-3 text-left text-base font-black text-ink shadow-pop transition ${tone}`}
                >
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${accentSolid} ${accentText} text-sm font-black`}>
                    {LETTERS[optionIndex]}
                  </span>
                  <span className="flex-1">{option}</span>
                  {reveal && isAnswer && <span aria-hidden>✅</span>}
                  {reveal && isPicked && !isAnswer && <span aria-hidden>❌</span>}
                </motion.button>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>

      <p className="mt-4 text-center text-xs font-bold text-ink/45">
        Tap the answer you think is right. Each answer locks in straight away!
      </p>
    </section>
  );
}
