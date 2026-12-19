import Link from "next/link";
import { GameType } from "@prisma/client";
import { ChoiceGame } from "@/components/games/ChoiceGame";
import { PageHeader } from "@/components/ui";
import { dailyQuestions } from "@/lib/game-data";
import { GAME_LIMITS, dayKey } from "@/lib/games";
import { prisma } from "@/lib/prisma";
import { requireActiveSubscription, requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function DailyQuizPage() {
  const scope = await requireScope();
  await requireActiveSubscription(scope);
  const today = dayKey();
  const played = await prisma.gamePlay.findFirst({
    where: { userId: scope.id, game: GameType.DAILY_QUIZ, dayKey: today },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <Link href="/learning/games" className="mb-4 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-black text-ink/60 shadow-pop">
        ← Back to the arcade
      </Link>
      <PageHeader
        emoji="☀️"
        title="Daily Quiz"
        subtitle={`Five fresh questions every day · up to ${GAME_LIMITS.DAILY_QUIZ.maxXp} XP`}
      />

      {played ? (
        <section className="rounded-blob border-[3px] border-ink/10 bg-gradient-to-br from-sunshine via-tangerine to-bubblegum p-6 text-center shadow-soft sm:p-8">
          <span className="text-6xl" aria-hidden>🏁</span>
          <h2 className="mt-3 text-2xl font-black text-ink sm:text-3xl">You finished today&apos;s quiz!</h2>
          <p className="mt-2 text-lg font-black text-ink/80">
            {played.correct} / {played.total} correct · +{played.points} XP
          </p>
          <p className="mt-1 text-sm font-bold text-ink/60">
            A brand-new quiz arrives tomorrow. Keep your streak alive! 🔥
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              href="/learning/games"
              className="inline-flex min-h-12 items-center gap-2 rounded-2xl border-[3px] border-ink/10 bg-white px-5 py-3 font-black text-ink shadow-pop transition hover:-translate-y-0.5"
            >
              🎮 Back to arcade
            </Link>
            <Link
              href="/learning/games/memory"
              className="inline-flex min-h-12 items-center gap-2 rounded-2xl border-[3px] border-ink/10 bg-grape px-5 py-3 font-black text-white shadow-pop transition hover:-translate-y-0.5"
            >
              🧠 Play Maths Memory
            </Link>
          </div>
        </section>
      ) : (
        <>
          <ChoiceGame game="DAILY_QUIZ" questions={dailyQuestions(today)} accent="tangerine" />
          <p className="mt-4 text-center text-xs font-semibold text-ink/50">
            ✨ Everyone in your class gets the same five questions today. Do your best!
          </p>
        </>
      )}
    </>
  );
}
