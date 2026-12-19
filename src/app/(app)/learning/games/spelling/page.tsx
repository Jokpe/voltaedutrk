import Link from "next/link";
import { SpellingGame, type SpellingRound } from "@/components/games/SpellingGame";
import { PageHeader } from "@/components/ui";
import { scrambleWord, spellingWords } from "@/lib/game-data";
import { GAME_LIMITS } from "@/lib/games";
import { requireActiveSubscription, requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function SpellingGamePage() {
  await requireActiveSubscription(await requireScope());
  const rounds: SpellingRound[] = spellingWords().map((word) => ({
    ...word,
    letters: scrambleWord(word.word),
  }));

  return (
    <>
      <Link href="/learning/games" className="mb-4 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-black text-ink/60 shadow-pop">
        ← Back to the arcade
      </Link>
      <PageHeader
        emoji="🐝"
        title="Spelling Bee"
        subtitle={`Build 5 words letter by letter · up to ${GAME_LIMITS.SPELLING_BEE.maxXp} XP`}
      />
      <SpellingGame rounds={rounds} />
      <p className="mt-4 text-center text-xs font-semibold text-ink/50">
        🐝 Read the clue, then tap the letters in the right order.
      </p>
    </>
  );
}
