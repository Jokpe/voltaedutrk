"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { setGameAvatar } from "@/app/actions";
import { AVATARS, type GameProfileSummary } from "@/lib/games";

export function GameProfileHero({
  profile,
  firstName,
}: {
  profile: GameProfileSummary;
  firstName: string;
}) {
  const router = useRouter();
  const [avatar, setAvatar] = useState(profile.avatar);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function choose(emoji: string, unlocked: boolean, label: string) {
    if (!unlocked) {
      setMessage(`Keep playing to unlock ${label}.`);
      return;
    }
    setMessage("");
    startTransition(async () => {
      try {
        const data = new FormData();
        data.set("avatar", emoji);
        const result = await setGameAvatar(data);
        if (result.ok) {
          setAvatar(result.avatar);
          setMessage(`${emoji} ${label} is now your buddy!`);
          router.refresh();
        }
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Could not change avatar.");
      }
    });
  }

  return (
    <section className="relative overflow-hidden rounded-blob border-[3px] border-ink/10 bg-gradient-to-br from-grape via-bubblegum to-tangerine p-5 text-white shadow-soft sm:p-7">
      <div aria-hidden className="pointer-events-none absolute -right-6 -top-8 text-[9rem] opacity-20">🎈</div>
      <div aria-hidden className="pointer-events-none absolute -bottom-10 left-10 text-[7rem] opacity-15">⭐</div>

      <div className="relative grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <motion.div
          key={avatar}
          initial={{ scale: 0.6, rotate: -12 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 240, damping: 16 }}
          className="mx-auto grid h-24 w-24 place-items-center rounded-blob border-[3px] border-white/50 bg-white text-6xl shadow-pop sm:mx-0"
        >
          <span aria-hidden>{avatar}</span>
        </motion.div>

        <div className="min-w-0 text-center sm:text-left">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-white/80">Your arcade buddy</p>
          <h2 className="mt-1 text-2xl font-black leading-tight sm:text-3xl">
            {firstName}, you are a {profile.levelTitle}!
          </h2>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-black sm:justify-start">
            <span className="rounded-full bg-white/20 px-3 py-1.5">⭐ {profile.xp} XP</span>
            <span className="rounded-full bg-white/20 px-3 py-1.5">🔥 {profile.streak} day streak</span>
            <span className="rounded-full bg-white/20 px-3 py-1.5">🎮 {profile.plays} games</span>
            <span className="rounded-full bg-sunshine px-3 py-1.5 text-ink">Level {profile.level}</span>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-[11px] font-black text-white/85">
              <span>Level {profile.level}</span>
              <span>{profile.nextXp ? `${profile.nextXp - profile.xp} XP to level ${profile.level + 1}` : "Top level reached! 🏆"}</span>
            </div>
            <div className="mt-1 h-4 overflow-hidden rounded-full bg-ink/25">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${profile.progress}%` }}
                transition={{ duration: 0.7, ease: "easeOut" }}
                className="h-full rounded-full bg-sunshine"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="relative mt-5 rounded-3xl bg-white/15 p-3 backdrop-blur-sm">
        <p className="px-1 text-xs font-black uppercase tracking-wider text-white/85">
          Choose your buddy — earn XP to unlock more
        </p>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {AVATARS.map((item) => {
            const unlocked = profile.xp >= item.xp;
            const selected = avatar === item.emoji;
            return (
              <button
                key={item.emoji}
                type="button"
                disabled={pending}
                onClick={() => choose(item.emoji, unlocked, item.label)}
                title={unlocked ? item.label : `${item.label} unlocks at ${item.xp} XP`}
                aria-pressed={selected}
                className={`relative flex min-w-[4.6rem] shrink-0 flex-col items-center gap-1 rounded-2xl border-[3px] px-2 py-2 text-center transition ${
                  selected
                    ? "border-sunshine bg-white text-ink shadow-pop"
                    : "border-white/30 bg-white/15 text-white hover:bg-white/25"
                } ${unlocked ? "" : "opacity-60"}`}
              >
                <span className="text-2xl" aria-hidden>{unlocked ? item.emoji : "🔒"}</span>
                <span className="text-[10px] font-black leading-tight">{item.label}</span>
                <span className="text-[9px] font-bold opacity-80">{item.xp} XP</span>
              </button>
            );
          })}
        </div>
        {message && (
          <p role="status" className="mt-2 rounded-xl bg-white/90 px-3 py-1.5 text-xs font-black text-ink">
            {message}
          </p>
        )}
      </div>
    </section>
  );
}
