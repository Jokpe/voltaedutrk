import Link from "next/link";
import { ChoiceGame } from "@/components/games/ChoiceGame";
import { PageHeader } from "@/components/ui";
import { scienceQuestions } from "@/lib/game-data";
import { GAME_LIMITS } from "@/lib/games";
import { requireActiveSubscription, requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function ScienceGamePage() {
  await requireActiveSubscription(await requireScope());
  return (
    <>
      <Link href="/learning/games" className="mb-4 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-black text-ink/60 shadow-pop">
        ← Back to the arcade
      </Link>
      <PageHeader
        emoji="🔬"
        title="Science Trivia"
        subtitle={`Five curious questions · up to ${GAME_LIMITS.SCIENCE_TRIVIA.maxXp} XP`}
      />
      <ChoiceGame game="SCIENCE_TRIVIA" questions={scienceQuestions()} accent="grape" />
      <p className="mt-4 text-center text-xs font-semibold text-ink/50">
        🔬 Look around you — science is everywhere in the Volta Region!
      </p>
    </>
  );
}
