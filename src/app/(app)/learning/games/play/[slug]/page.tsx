import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { ChoiceGame } from "@/components/games/ChoiceGame";
import { MemoryGame } from "@/components/games/MemoryGame";
import { SpellingGame } from "@/components/games/SpellingGame";
import { PageHeader } from "@/components/ui";
import { GAME_BAND_META, gameBandForLevel } from "@/lib/game-bands";
import { buildCurriculumRound } from "@/lib/curriculum-banks";
import { SUBJECT_META, findCurriculumGame } from "@/lib/curriculum-games";
import { GAME_LIMITS } from "@/lib/games";
import { prisma } from "@/lib/prisma";
import { requireActiveSubscription, requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

const ACCENT = { MATHS: "sky", SCIENCE: "grape", ENGLISH: "mint" } as const;

export default async function CurriculumGamePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ level?: string }>;
}) {
  const scope = await requireScope();
  await requireActiveSubscription(scope);
  const { slug } = await params;
  const query = await searchParams;
  const game = findCurriculumGame(slug);
  if (!game) notFound();

  const studentClass =
    scope.role === Role.STUDENT && scope.classId
      ? await prisma.schoolClass.findUnique({
          where: { id: scope.classId },
          select: { level: true },
        })
      : null;
  const level =
    (typeof query.level === "string" && query.level.trim()) ||
    studentClass?.level ||
    "Basic 1";
  const band = gameBandForLevel(level);
  const round = buildCurriculumRound(game, band);
  const subject = SUBJECT_META[game.subject];
  const bandMeta = GAME_BAND_META[band];
  const limits = GAME_LIMITS[game.gameType];

  return (
    <>
      <Link
        href={`/learning/games?level=${encodeURIComponent(level)}`}
        className="mb-4 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-black text-ink/60 shadow-pop"
      >
        ← Back to the arcade
      </Link>
      <PageHeader
        emoji={game.emoji}
        title={game.title}
        subtitle={`${subject.label} · ${bandMeta.label} (${level}) · up to ${limits.maxXp} XP`}
      />

      <div className="mb-5 flex flex-wrap items-center justify-center gap-2">
        <span className={`rounded-full px-3 py-1 text-xs font-black ${subject.badgeClass}`}>
          {subject.emoji} {subject.label}
        </span>
        <span className="rounded-full border-2 border-ink/10 bg-white px-3 py-1 text-xs font-black text-ink/70">
          {bandMeta.emoji} {bandMeta.label} · {level}
        </span>
      </div>

      {round.kind === "QUIZ" && (
        <ChoiceGame
          game="CLASS_QUIZ"
          questions={round.questions}
          accent={ACCENT[game.subject]}
          subject={game.subject}
        />
      )}
      {round.kind === "SPELLING" && (
        <SpellingGame
          game="CLASS_SPELLING"
          rounds={round.rounds}
          subject={game.subject}
        />
      )}
      {round.kind === "MEMORY" && (
        <MemoryGame
          game="CLASS_MEMORY"
          cards={round.cards}
          subject={game.subject}
        />
      )}

      <p className="mt-4 text-center text-xs font-semibold text-ink/50">
        🎮 {bandMeta.description} Questions are matched to your class level.
      </p>
    </>
  );
}
