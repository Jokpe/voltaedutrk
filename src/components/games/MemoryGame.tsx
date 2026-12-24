"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { submitGamePlay } from "@/app/actions";
import { GameResultPanel } from "@/components/games/GameResultPanel";
import { shuffle, type MemoryCard } from "@/lib/game-data";
import type { GameSubject } from "@/lib/curriculum-games";
import type { GameReward } from "@/lib/games";

export function MemoryGame({
  cards,
  game = "MEMORY_MATHS",
  subject,
}: {
  cards: MemoryCard[];
  game?: "MEMORY_MATHS" | "CLASS_MEMORY";
  subject?: GameSubject;
}) {
  const deckSize = cards.length;
  const pairCount = deckSize / 2;
  const [deck, setDeck] = useState<MemoryCard[]>(cards);
  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);
  const [finished, setFinished] = useState(false);
  const [reward, setReward] = useState<GameReward | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function finish(correctCount: number, moveCount: number) {
    setFinished(true);
    setSubmitting(true);
    setError("");
    try {
      const data = new FormData();
      data.set("game", game);
      data.set("correct", String(correctCount));
      data.set("total", String(pairCount));
      data.set("moves", String(moveCount));
      if (subject) data.set("subject", subject);
      const result = await submitGamePlay(data);
      setReward(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your score.");
    } finally {
      setSubmitting(false);
    }
  }

  function flip(card: MemoryCard) {
    if (locked || finished) return;
    if (flipped.includes(card.id) || matched.includes(card.pairId)) return;

    if (flipped.length === 0) {
      setFlipped([card.id]);
      return;
    }

    const first = deck.find((item) => item.id === flipped[0]);
    if (!first) {
      setFlipped([card.id]);
      return;
    }

    const nextMoves = moves + 1;
    setMoves(nextMoves);

    if (first.pairId === card.pairId && first.id !== card.id) {
      const nextMatched = [...matched, card.pairId];
      setFlipped([]);
      setMatched(nextMatched);
      if (nextMatched.length === pairCount) {
        timer.current = setTimeout(() => void finish(nextMatched.length, nextMoves), 350);
      }
      return;
    }

    setFlipped([first.id, card.id]);
    setLocked(true);
    timer.current = setTimeout(() => {
      setFlipped([]);
      setLocked(false);
    }, 850);
  }

  function replay() {
    if (timer.current) clearTimeout(timer.current);
    setDeck(shuffle(cards));
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setLocked(false);
    setFinished(false);
    setReward(null);
    setSubmitting(false);
    setError("");
  }

  if (finished) {
    return (
      <GameResultPanel
        correct={pairCount}
        total={pairCount}
        reward={reward}
        submitting={submitting}
        error={error}
        onReplay={replay}
      />
    );
  }

  return (
    <section className="rounded-blob border-[3px] border-ink/10 bg-sky/15 p-4 shadow-soft sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-black text-ink/60">
          Match every problem with its answer
        </p>
        <div className="flex gap-2 text-xs font-black">
          <span className="rounded-full bg-white px-3 py-1.5 text-ink/70">🔄 {moves} moves</span>
          <span className="rounded-full bg-mint px-3 py-1.5 text-white">✅ {matched.length}/{pairCount}</span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-3">
        {deck.map((card) => {
          const faceUp = flipped.includes(card.id) || matched.includes(card.pairId);
          const isMatched = matched.includes(card.pairId);
          return (
            <motion.button
              key={card.id}
              type="button"
              onClick={() => flip(card)}
              whileTap={{ scale: 0.94 }}
              animate={isMatched ? { opacity: 0.55, scale: 0.97 } : { opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
              disabled={faceUp || locked}
              aria-label={faceUp ? card.text : "Hidden card"}
              className={`grid aspect-square place-items-center rounded-2xl border-[3px] p-1 text-center shadow-pop transition sm:rounded-3xl ${
                faceUp
                  ? card.kind === "PROMPT"
                    ? "border-sky bg-sky/30 text-ink"
                    : "border-sunshine bg-sunshine/40 text-ink"
                  : "border-ink/10 bg-grape text-white hover:-translate-y-0.5 hover:bg-grape/90"
              } ${isMatched ? "border-mint bg-mint/25" : ""}`}
            >
              {faceUp ? (
                <span className="flex flex-col items-center gap-0.5">
                  <span className="text-[9px] font-black uppercase tracking-wide opacity-55">
                    {card.kind === "PROMPT" ? "Problem" : "Answer"}
                  </span>
                  <span className="text-base font-black leading-none sm:text-xl">{card.text}</span>
                </span>
              ) : (
                <span className="text-2xl opacity-90" aria-hidden>❓</span>
              )}
            </motion.button>
          );
        })}
      </div>

      <p className="mt-4 text-center text-xs font-bold text-ink/45">
        💡 Tip: fewer moves means more XP. Remember where each card hides!
      </p>
    </section>
  );
}
