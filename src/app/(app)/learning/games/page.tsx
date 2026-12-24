import { GameType, Role } from "@prisma/client";
import { AreaBadge } from "@/components/AreaBadge";
import { GameCard } from "@/components/games/GameCard";
import { GameProfileHero } from "@/components/games/GameProfileHero";
import { LevelPicker } from "@/components/games/LevelPicker";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { GAME_BAND_META, gameBandForLevel } from "@/lib/game-bands";
import { BADGES, GAME_TYPES, dayKey, type GameTypeKey } from "@/lib/games";
import { getGameLeaderboards, getGameProfile } from "@/lib/games-server";
import {
  CURRICULUM_GAMES, GAME_SUBJECTS, SUBJECT_META, curriculumGamesBySubject, curriculumHref,
} from "@/lib/curriculum-games";
import { prisma } from "@/lib/prisma";
import { requireActiveSubscription, requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

const RANK_MEDALS = ["🥇", "🥈", "🥉"];
const DEFAULT_LEVEL = "Basic 1";

export default async function GamesPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string }>;
}) {
  const scope = await requireScope();
  await requireActiveSubscription(scope);
  const today = dayKey();
  const query = await searchParams;

  const studentClass =
    scope.role === Role.STUDENT && scope.classId
      ? await prisma.schoolClass.findUnique({
          where: { id: scope.classId },
          select: { level: true },
        })
      : null;
  const requested = typeof query.level === "string" ? query.level.trim() : "";
  const activeLevel = requested || studentClass?.level || DEFAULT_LEVEL;
  const band = gameBandForLevel(activeLevel);
  const bandMeta = GAME_BAND_META[band];

  const [profile, boards, todayPlay] = await Promise.all([
    getGameProfile(scope.id),
    getGameLeaderboards(scope),
    prisma.gamePlay.findFirst({
      where: { userId: scope.id, game: GameType.DAILY_QUIZ, dayKey: today },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const firstName = scope.name.trim().split(/\s+/)[0] || "Friend";
  const earned = new Set(profile.badgeIds);
  const bySubject = curriculumGamesBySubject();

  return (
    <>
      <PageHeader
        emoji="🎮"
        title="The Jokpe Arcade"
        subtitle="Play, practise and grow your XP — learning should feel like a game!"
        action={<AreaBadge compact />}
      />

      <GameProfileHero profile={profile} firstName={firstName} />

      <section className="mt-7">
        <Card tint="sky">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-wide text-ink/55">
                Your class-level games
              </p>
              <h2 className="mt-1 text-xl font-black text-ink">
                {bandMeta.emoji} {bandMeta.label} · {activeLevel}
              </h2>
              <p className="mt-1 text-sm font-semibold text-ink/60">
                {bandMeta.description} {CURRICULUM_GAMES.length} games in Mathematics, Science and English, plus the {GAME_TYPES.length} classics below.
              </p>
            </div>
            <LevelPicker level={activeLevel} />
          </div>
        </Card>
      </section>

      {GAME_SUBJECTS.map((subjectKey) => {
        const subject = SUBJECT_META[subjectKey];
        const games = bySubject[subjectKey];
        return (
          <section key={subjectKey} className="mt-8">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-xl font-black text-ink sm:text-2xl">
                  {subject.emoji} {subject.label} games
                </h2>
                <p className="text-sm font-bold text-ink/55">
                  {games.length} games matched to {activeLevel}. Every round earns XP!
                </p>
              </div>
              <span className={`rounded-full px-3 py-1.5 text-xs font-black ${subject.badgeClass}`}>
                {activeLevel}
              </span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {games.map((game, index) => (
                <GameCard
                  key={game.slug}
                  game={game.gameType}
                  index={index}
                  href={curriculumHref(game.slug, activeLevel)}
                  label={game.title}
                  emoji={game.emoji}
                  tagline={game.tagline}
                  description={game.description}
                  badge={subject.label}
                />
              ))}
            </div>
          </section>
        );
      })}

      <section className="mt-8">
        <div className="mb-4">
          <h2 className="text-xl font-black text-ink sm:text-2xl">🕹️ Arcade classics</h2>
          <p className="text-sm font-bold text-ink/55">Four quick favourites. Every round earns XP!</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {GAME_TYPES.map((game, index) => {
            const note =
              game === "DAILY_QUIZ" && todayPlay
                ? `Finished today: ${todayPlay.correct}/${todayPlay.total} · +${todayPlay.points} XP`
                : undefined;
            return <GameCard key={game} game={game as GameTypeKey} index={index} note={note} />;
          })}
        </div>
      </section>

      <section className="mt-8 grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <Card tint="sunshine">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-black text-ink">🏅 Badge shelf</h2>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-ink/60">
              {earned.size}/{BADGES.length}
            </span>
          </div>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            Collect them all by playing, practising and being curious.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {BADGES.map((badge) => {
              const has = earned.has(badge.id);
              return (
                <div
                  key={badge.id}
                  title={badge.description}
                  className={`rounded-2xl border-[3px] p-3 text-center transition ${
                    has
                      ? "border-mint bg-white shadow-pop"
                      : "border-dashed border-ink/15 bg-white/50 opacity-70"
                  }`}
                >
                  <span className={`text-3xl ${has ? "animate-float" : "grayscale"}`} aria-hidden>
                    {has ? badge.emoji : "🔒"}
                  </span>
                  <p className="mt-1 text-xs font-black leading-tight text-ink">{badge.label}</p>
                  <p className="mt-0.5 text-[10px] font-bold leading-tight text-ink/50">{badge.description}</p>
                </div>
              );
            })}
          </div>
        </Card>

        <div className="space-y-5">
          <Card tint="sky">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-black text-ink">⚡ Top XP learners</h2>
              <span className="text-2xl" aria-hidden>🏆</span>
            </div>
            <p className="mt-1 text-xs font-bold text-ink/55">Only first names are shown on the leaderboard.</p>
            <div className="mt-3 space-y-2">
              {boards.top.length === 0 ? (
                <EmptyState emoji="🌱" message="No games played in your area yet. Be the first champion!" />
              ) : (
                boards.top.map((learner) => (
                  <div
                    key={learner.userId}
                    className={`flex items-center gap-3 rounded-2xl border-2 px-3 py-2 ${
                      learner.userId === scope.id ? "border-grape bg-white" : "border-ink/5 bg-white/70"
                    }`}
                  >
                    <span className="w-7 text-center text-lg font-black">
                      {RANK_MEDALS[learner.rank - 1] ?? learner.rank}
                    </span>
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-sunshine/40 text-xl" aria-hidden>
                      {learner.avatar}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-black text-ink">
                        {learner.name}
                        {learner.userId === scope.id && <span className="ml-1 text-[10px] text-grape">(you)</span>}
                      </p>
                      <p className="truncate text-[11px] font-bold text-ink/50">
                        {learner.className ?? "Learner"} · 🔥 {learner.streak}
                      </p>
                    </div>
                    <span className="rounded-full bg-grape/10 px-2.5 py-1 text-xs font-black text-grape">
                      {learner.xp} XP
                    </span>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card tint="mint">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-black text-ink">☀️ Today&apos;s quiz stars</h2>
              <span className="text-2xl" aria-hidden>🌟</span>
            </div>
            <p className="mt-1 text-xs font-bold text-ink/55">Best Daily Quiz score from today.</p>
            <div className="mt-3 space-y-2">
              {boards.daily.length === 0 ? (
                <EmptyState emoji="☀️" message="The Daily Quiz is waiting for its first star today!" />
              ) : (
                boards.daily.map((learner) => (
                  <div
                    key={learner.userId}
                    className={`flex items-center gap-3 rounded-2xl border-2 px-3 py-2 ${
                      learner.userId === scope.id ? "border-grape bg-white" : "border-ink/5 bg-white/70"
                    }`}
                  >
                    <span className="w-7 text-center text-lg font-black">
                      {RANK_MEDALS[learner.rank - 1] ?? learner.rank}
                    </span>
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-mint/20 text-xl" aria-hidden>
                      {learner.avatar}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-black text-ink">{learner.name}</p>
                      <p className="text-[11px] font-bold text-ink/50">
                        {learner.correct}/{learner.total} correct
                      </p>
                    </div>
                    <span className="rounded-full bg-mint/20 px-2.5 py-1 text-xs font-black text-ink">
                      {learner.points} XP
                    </span>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-xl font-black text-ink">✨ Did you know?</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { emoji: "🌊", title: "Lake Volta", text: "One of the world's largest artificial lakes is right here in the Volta Region!" },
            { emoji: "⛰️", title: "Mount Afadja", text: "Ghana's highest mountain stands tall in the Volta Region." },
            { emoji: "🎶", title: "Ewe rhythms", text: "The Volta Region is famous for its drums and dances." },
            { emoji: "🍲", title: "Fufu & soup", text: "A favourite meal shared by families across Ghana." },
          ].map((fact) => (
            <div key={fact.title} className="rounded-3xl border-[3px] border-ink/10 bg-white p-4 text-center shadow-soft">
              <span className="text-3xl" aria-hidden>{fact.emoji}</span>
              <p className="mt-2 text-sm font-black text-ink">{fact.title}</p>
              <p className="mt-1 text-xs font-semibold text-ink/60">{fact.text}</p>
            </div>
          ))}
        </div>
      </section>

      <p className="mt-6 text-center text-sm font-bold text-ink/50">
        🎉 Arcade XP is just for fun — it never changes your official school results.
      </p>
    </>
  );
}
