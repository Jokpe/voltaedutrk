"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { submitGamePlay } from "@/app/actions";
import { GameResultPanel } from "@/components/games/GameResultPanel";
import type { GameSubject } from "@/lib/curriculum-games";
import type { GameReward } from "@/lib/games";

export type SpellingRound = {
  word: string;
  clue: string;
  emoji: string;
  letters: string[];
};

export function SpellingGame({
  rounds,
  game = "SPELLING_BEE",
  subject,
}: {
  rounds: SpellingRound[];
  game?: "SPELLING_BEE" | "CLASS_SPELLING";
  subject?: GameSubject;
}) {
  const total = rounds.length;
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [checked, setChecked] = useState<boolean | null>(null);
  const [correct, setCorrect] = useState(0);
  const [finished, setFinished] = useState(false);
  const [reward, setReward] = useState<GameReward | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const round = rounds[index];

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

  function tapLetter(letterIndex: number) {
    if (checked !== null || picked.includes(letterIndex) || !round) return;
    if (picked.length >= round.word.length) return;
    setPicked((current) => [...current, letterIndex]);
  }

  function backspace() {
    if (checked !== null) return;
    setPicked((current) => current.slice(0, -1));
  }

  function check() {
    if (!round || checked !== null || picked.length !== round.word.length) return;
    const attempt = picked.map((letterIndex) => round.letters[letterIndex]).join("");
    const isRight = attempt === round.word;
    const nextCorrect = correct + (isRight ? 1 : 0);
    if (isRight) setCorrect(nextCorrect);
    setChecked(isRight);

    timer.current = setTimeout(() => {
      if (index + 1 >= total) {
        void finish(nextCorrect);
      } else {
        setIndex((current) => current + 1);
        setPicked([]);
        setChecked(null);
      }
    }, 1500);
  }

  function replay() {
    if (timer.current) clearTimeout(timer.current);
    setIndex(0);
    setPicked([]);
    setChecked(null);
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
        onReplay={replay}
      />
    );
  }

  if (!round) return null;

  const attempt = picked.map((letterIndex) => round.letters[letterIndex]).join("");

  return (
    <section className="rounded-blob border-[3px] border-ink/10 bg-mint/15 p-4 shadow-soft sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-black text-ink/60">Word {index + 1} of {total}</p>
        <p className="rounded-full bg-sunshine px-3 py-1 text-xs font-black text-ink">🐝 {correct} correct</p>
      </div>

      <div className="mt-3 h-3 overflow-hidden rounded-full bg-ink/10">
        <motion.div
          animate={{ width: `${Math.round(((index + (checked !== null ? 1 : 0)) / total) * 100)}%` }}
          transition={{ duration: 0.3 }}
          className="h-full rounded-full bg-mint"
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={index}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.22 }}
          className="mt-5"
        >
          <div className="rounded-3xl bg-white p-5 text-center shadow-pop">
            <span className="text-5xl" aria-hidden>{round.emoji}</span>
            <p className="mt-2 text-xs font-black uppercase tracking-wider text-mint">Clue</p>
            <p className="mt-1 text-lg font-black leading-snug text-ink">{round.clue}</p>
            <p className="mt-2 text-xs font-bold text-ink/55">{round.word.length} letters · starts with “{round.word[0]}”</p>
          </div>

          <div className="mt-4 flex justify-center gap-1.5">
            {Array.from({ length: round.word.length }, (_, slotIndex) => (
              <span
                key={`${index}-${slotIndex}`}
                className={`grid h-12 w-9 place-items-center rounded-xl border-[3px] text-xl font-black shadow-pop sm:h-14 sm:w-11 ${
                  checked === true
                    ? "border-mint bg-mint/25 text-ink"
                    : checked === false
                      ? "border-bubblegum bg-bubblegum/15 text-ink"
                      : picked[slotIndex] !== undefined
                        ? "border-grape bg-grape/10 text-ink"
                        : "border-dashed border-ink/20 bg-white text-ink/30"
                }`}
              >
                {picked[slotIndex] !== undefined ? round.letters[picked[slotIndex]] : "•"}
              </span>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {round.letters.map((letter, letterIndex) => {
              const used = picked.includes(letterIndex);
              return (
                <motion.button
                  key={`${index}-${letterIndex}-${letter}`}
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => tapLetter(letterIndex)}
                  disabled={used || checked !== null}
                  className={`grid h-12 w-12 place-items-center rounded-2xl border-[3px] text-lg font-black shadow-pop transition ${
                    used
                      ? "border-ink/5 bg-cream text-ink/20"
                      : "border-ink/10 bg-white text-ink hover:-translate-y-0.5 hover:bg-sunshine/30"
                  }`}
                >
                  {letter}
                </motion.button>
              );
            })}
          </div>

          {checked !== null ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`mt-4 rounded-2xl px-3 py-3 text-center text-sm font-black ${
                checked ? "bg-mint/20 text-ink" : "bg-bubblegum/20 text-ink"
              }`}
            >
              {checked ? (
                <>🎉 Yes! “{round.word}” is correct!</>
              ) : (
                <>💪 Close! The word is “{round.word}”. You used “{attempt}”.</>
              )}
            </motion.div>
          ) : (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={backspace}
                disabled={picked.length === 0}
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl border-[3px] border-ink/10 bg-white px-4 py-2 text-sm font-black text-ink shadow-pop transition hover:-translate-y-0.5 disabled:opacity-40"
              >
                ⌫ Undo
              </button>
              <button
                type="button"
                onClick={check}
                disabled={picked.length !== round.word.length}
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl border-[3px] border-ink/10 bg-mint px-5 py-2 text-base font-black text-white shadow-pop transition hover:-translate-y-0.5 disabled:opacity-40"
              >
                ✅ Check word
              </button>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <p className="mt-4 text-center text-xs font-bold text-ink/45">
        🐝 Tap the letters in the right order. Every word is a new adventure!
      </p>
    </section>
  );
}
