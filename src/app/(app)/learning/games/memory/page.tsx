import Link from "next/link";
import { MemoryGame } from "@/components/games/MemoryGame";
import { PageHeader } from "@/components/ui";
import { buildMemoryDeck, memoryPairs } from "@/lib/game-data";
import { GAME_LIMITS } from "@/lib/games";
import { requireActiveSubscription, requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function MemoryGamePage() {
  await requireActiveSubscription(await requireScope());
  const cards = buildMemoryDeck(memoryPairs());

  return (
    <>
      <Link href="/learning/games" className="mb-4 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-black text-ink/60 shadow-pop">
        ← Back to the arcade
      </Link>
      <PageHeader
        emoji="🧠"
        title="Maths Memory"
        subtitle={`Match 8 sums with their answers · up to ${GAME_LIMITS.MEMORY_MATHS.maxXp} XP`}
      />
      <MemoryGame cards={cards} />
      <p className="mt-4 text-center text-xs font-semibold text-ink/50">
        🧠 A memory game builds your Maths brain. Fewer moves = more XP!
      </p>
    </>
  );
}
