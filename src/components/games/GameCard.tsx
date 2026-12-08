"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { GAME_LIMITS, GAME_META, type GameTypeKey } from "@/lib/games";

export function GameCard({
  game,
  index = 0,
  note,
}: {
  game: GameTypeKey;
  index?: number;
  note?: string;
}) {
  const meta = GAME_META[game];
  const limits = GAME_LIMITS[game];

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.3, ease: "easeOut" }}
      whileHover={{ y: -4 }}
      className="h-full"
    >
      <Link
        href={meta.href}
        className={`group flex h-full flex-col rounded-blob border-[3px] border-ink/10 ${meta.tint} p-5 shadow-soft transition hover:shadow-pop`}
      >
        <div className="flex items-start justify-between gap-3">
          <motion.span
            whileHover={{ rotate: [0, -8, 8, 0] }}
            transition={{ duration: 0.5 }}
            className={`grid h-16 w-16 place-items-center rounded-3xl ${meta.solid} text-4xl shadow-pop`}
            aria-hidden
          >
            {meta.emoji}
          </motion.span>
          <span className="rounded-full border-2 border-ink/10 bg-white/80 px-3 py-1 text-[11px] font-black text-ink/70">
            {limits.total} {game === "MEMORY_MATHS" ? "pairs" : "rounds"} · {limits.maxXp} XP
          </span>
        </div>

        <h3 className="mt-4 text-xl font-black text-ink">{meta.label}</h3>
        <p className="mt-1 text-sm font-bold text-ink/60">{meta.tagline}</p>
        <p className="mt-2 flex-1 text-sm font-semibold text-ink/70">{meta.description}</p>

        {note && (
          <p className="mt-3 rounded-2xl bg-white/70 px-3 py-2 text-xs font-black text-ink/70">{note}</p>
        )}

        <span
          className={`mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-[3px] border-ink/10 ${meta.solid} ${meta.onSolid} px-4 py-2 text-base font-black shadow-pop transition group-hover:-translate-y-0.5`}
        >
          Play now <span aria-hidden>▶</span>
        </span>
      </Link>
    </motion.div>
  );
}
