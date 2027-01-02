"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { badgesForIds, levelFor, type GameReward } from "@/lib/games";

const CONFETTI = ["⭐", "🎉", "✨", "🌟", "🎈", "💫"];

export function GameResultPanel({
  correct,
  total,
  reward,
  submitting,
  error,
  onReplay,
}: {
  correct: number;
  total: number;
  reward: GameReward | null;
  submitting: boolean;
  error?: string;
  onReplay?: () => void;
}) {
  const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
  const stars = percent === 100 ? 3 : percent >= 60 ? 2 : percent >= 30 ? 1 : 0;
  const face = percent === 100 ? "🏆" : percent >= 60 ? "🌟" : "💪";
  const title =
    percent === 100 ? "Perfect round!" : percent >= 60 ? "Great playing!" : "Nice try - keep going!";
  const newBadges = reward ? badgesForIds(reward.newBadges) : [];
  const level = reward ? levelFor(reward.totalXp).current : null;

  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.94, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      className="relative overflow-hidden rounded-blob border-[3px] border-ink/10 bg-white p-5 shadow-soft sm:p-7"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {CONFETTI.map((emoji, index) => (
          <motion.span
            key={`${emoji}-${index}`}
            initial={{ y: -20, opacity: 0, rotate: 0 }}
            animate={{ y: 240, opacity: [0, 1, 0], rotate: index % 2 ? 180 : -180 }}
            transition={{
              duration: 1.8 + index * 0.15,
              delay: index * 0.08,
              repeat: Infinity,
              repeatDelay: 1.2,
              ease: "easeIn",
            }}
            className="absolute text-2xl"
            style={{ left: `${8 + index * 15}%` }}
          >
            {emoji}
          </motion.span>
        ))}
      </div>

      <div className="relative text-center">
        <motion.div
          initial={{ scale: 0.4 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.1 }}
          className="mx-auto grid h-24 w-24 place-items-center rounded-blob bg-sunshine text-6xl shadow-pop"
          aria-hidden
        >
          {face}
        </motion.div>
        <h2 className="mt-4 text-2xl font-black text-ink sm:text-3xl">{title}</h2>
        <p className="mt-1 text-sm font-bold text-ink/60">
          You got {correct} out of {total} right.
        </p>

        <div className="mt-3 flex justify-center gap-1 text-3xl" aria-label={`${stars} out of 3 stars`}>
          {[0, 1, 2].map((index) => (
            <motion.span
              key={index}
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 0.2 + index * 0.12, type: "spring", stiffness: 300 }}
              className={index < stars ? "" : "opacity-25 grayscale"}
            >
              ⭐
            </motion.span>
          ))}
        </div>

        <p className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-grape/10 px-4 py-2 text-lg font-black text-grape">
          {submitting ? "💾 Saving your XP..." : reward ? `+${reward.xp} XP earned!` : "Round finished"}
        </p>

        {reward && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="mx-auto mt-4 grid max-w-md gap-2 text-sm font-bold text-ink/70"
          >
            <p>
              ⭐ Total: <span className="font-black text-ink">{reward.totalXp} XP</span>
              {level && <span> - Level {level.level} {level.title}</span>}
              {reward.streak > 1 && <span> - 🔥 {reward.streak} day streak</span>}
            </p>

            {newBadges.length > 0 && (
              <div className="rounded-2xl bg-sunshine/30 px-3 py-3">
                <p className="text-xs font-black uppercase tracking-wide text-ink/60">New badge unlocked!</p>
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  {newBadges.map((badge) => (
                    <span key={badge.id} className="rounded-full bg-white px-3 py-1.5 text-xs font-black text-ink shadow-pop">
                      {badge.emoji} {badge.label}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {reward.newAvatars.length > 0 && (
              <div className="rounded-2xl bg-mint/20 px-3 py-3">
                <p className="text-xs font-black uppercase tracking-wide text-ink/60">New avatar unlocked!</p>
                <p className="mt-1 text-3xl">{reward.newAvatars.join(" ")}</p>
              </div>
            )}
          </motion.div>
        )}

        {error && (
          <p role="alert" className="mx-auto mt-4 max-w-md rounded-2xl bg-bubblegum/20 px-3 py-2 text-sm font-black text-ink">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {onReplay && (
            <button
              type="button"
              onClick={onReplay}
              disabled={submitting}
              className="inline-flex min-h-12 items-center gap-2 rounded-2xl border-[3px] border-ink/10 bg-mint px-5 py-3 text-base font-black text-white shadow-pop transition hover:-translate-y-0.5 disabled:opacity-50"
            >
              🔁 Play again
            </button>
          )}
          <Link
            href="/learning/games"
            className="inline-flex min-h-12 items-center gap-2 rounded-2xl border-[3px] border-ink/10 bg-grape px-5 py-3 text-base font-black text-white shadow-pop transition hover:-translate-y-0.5"
          >
            🎮 Back to arcade
          </Link>
        </div>
      </div>
    </motion.section>
  );
}
