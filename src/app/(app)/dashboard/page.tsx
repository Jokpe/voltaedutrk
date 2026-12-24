import { Prisma, Role } from "@prisma/client";
import { AreaBadge } from "@/components/AreaBadge";
import { Card, EmptyState, LinkButton, PageHeader, StatCard } from "@/components/ui";
import { getAreaChain, getAreaLabel } from "@/lib/area";
import { INVITE_EMOJI, INVITE_LABEL, NEXT_INVITE_ROLE } from "@/lib/invite";
import { prisma } from "@/lib/prisma";
import { navForRole } from "@/lib/navigation";
import { ROLE_LABEL } from "@/lib/roles";
import {
  announcementWhere,
  circuitWhere,
  classWhere,
  districtWhere,
  regionWhere,
  requireScope,
  schoolWhere,
  userWhere,
} from "@/lib/scope";

export const dynamic = "force-dynamic";

const TONES = ["grape", "sunshine", "bubblegum", "mint", "sky", "ink"] as const;

type Stat = { emoji: string; label: string; value: string | number };

export default async function DashboardPage() {
  const scope = await requireScope();
  const [areaChain, areaLabel] = await Promise.all([getAreaChain(scope), getAreaLabel(scope)]);

  const isLearner = scope.role === Role.STUDENT || scope.role === Role.PARENT;
  const learnerIds =
    scope.role === Role.STUDENT
      ? [scope.id]
      : scope.role === Role.PARENT
        ? scope.childIds
        : [];

  const classIds = [...scope.classIds, ...(scope.classId ? [scope.classId] : [])];
  const childScopes =
    scope.role === Role.PARENT && scope.childIds.length
      ? await prisma.user.findMany({
          where: { id: { in: scope.childIds } },
          select: { schoolId: true, classId: true },
        })
      : [];
  const schoolIds = new Set<string>();
  if (scope.schoolId) schoolIds.add(scope.schoolId);
  childScopes.forEach((child) => child.schoolId && schoolIds.add(child.schoolId));
  const classIdsWithChildren = new Set(classIds);
  childScopes.forEach((child) => child.classId && classIdsWithChildren.add(child.classId));

  const resourceWhere: Prisma.ResourceWhereInput = {
    published: true,
    OR: [
      { classId: null, schoolId: null },
      ...[...schoolIds].map((schoolId) => ({ schoolId, classId: null })),
      ...[...classIdsWithChildren].map((classId) => ({ classId })),
    ],
  };

  const learnerWhere: Prisma.UserWhereInput = {
    id: { in: learnerIds.length ? learnerIds : ["__none__"] },
  };
  const scoreWhere: Prisma.ScoreWhereInput = { student: { is: learnerWhere } };
  const attendanceWhere: Prisma.AttendanceWhereInput = { student: { is: learnerWhere } };

  const [
    regionCount,
    districtCount,
    circuitCount,
    schoolCount,
    peopleCount,
    classCount,
    subjectCount,
    assignmentCount,
    resourceCount,
    announcementCount,
    scoreCount,
    attendanceCount,
    average,
    announcements,
  ] = await Promise.all([
    prisma.region.count({ where: regionWhere(scope) }),
    prisma.district.count({ where: districtWhere(scope) }),
    prisma.circuit.count({ where: circuitWhere(scope) }),
    prisma.school.count({ where: schoolWhere(scope) }),
    prisma.user.count({ where: userWhere(scope) }),
    prisma.schoolClass.count({ where: classWhere(scope) }),
    prisma.subject.count({
      where: {
        OR: [{ schoolId: null }, ...(scope.schoolId ? [{ schoolId: scope.schoolId }] : [])],
      },
    }),
    prisma.assignment.count({ where: { school: { is: schoolWhere(scope) } } }),
    prisma.resource.count({ where: resourceWhere }),
    prisma.announcement.count({ where: announcementWhere(scope) }),
    prisma.score.count({ where: scoreWhere }),
    prisma.attendance.count({ where: attendanceWhere }),
    prisma.score.aggregate({ where: scoreWhere, _avg: { value: true } }),
    prisma.announcement.findMany({
      where: announcementWhere(scope),
      take: 5,
      orderBy: { createdAt: "desc" },
      include: { author: { select: { name: true, emoji: true } } },
    }),
  ]);

  const recentScores = isLearner
    ? await prisma.score.findMany({
        where: scoreWhere,
        take: 4,
        orderBy: { updatedAt: "desc" },
        include: { subject: { select: { name: true, emoji: true } } },
      })
    : [];

  const gameProfile = scope.role === Role.STUDENT
    ? await prisma.gameProfile.findUnique({ where: { userId: scope.id } })
    : null;
  const firstName = scope.name.trim().split(/\s+/)[0] || "Friend";

  const learnerStats: Stat[] = [
    {
      emoji: "⭐",
      label: "Average mark",
      value: average._avg.value === null ? "—" : `${average._avg.value.toFixed(1)}%`,
    },
    { emoji: "📝", label: "Results recorded", value: scoreCount },
    { emoji: "📚", label: "Resources for you", value: resourceCount },
    { emoji: "✅", label: "Attendance entries", value: attendanceCount },
    { emoji: "📣", label: "Announcements", value: announcementCount },
  ];

  const placeStat: Stat =
    scope.role === Role.SUPER_ADMIN
      ? { emoji: "🌍", label: "Regions", value: regionCount }
      : scope.role === Role.REGION_ADMIN
        ? { emoji: "🏙️", label: "Districts here", value: districtCount }
        : scope.role === Role.DISTRICT_ADMIN
          ? { emoji: "🧭", label: "Circuits here", value: circuitCount }
          : scope.role === Role.CIRCUIT_ADMIN
            ? { emoji: "🏫", label: "Schools here", value: schoolCount }
            : { emoji: "🎒", label: "My classes", value: classCount };

  const staffStats: Stat[] = [
    placeStat,
    { emoji: "👥", label: "People in scope", value: peopleCount },
    { emoji: "📝", label: "Scores recorded", value: scoreCount },
    { emoji: "📌", label: "Assignments", value: assignmentCount },
    { emoji: "📚", label: "Resources", value: resourceCount },
    { emoji: "📣", label: "Announcements", value: announcementCount },
  ];

  const stats = (isLearner ? learnerStats : staffStats).slice(0, 6);
  const nextInviteRole = NEXT_INVITE_ROLE[scope.role];
  const quickLinks = navForRole(scope.role)
    .filter((item) => item.href !== "/dashboard")
    .slice(0, 6);

  const chain = [
    { role: Role.SUPER_ADMIN, label: "GES HQ", emoji: "🏛️", tone: "bg-grape text-white" },
    { role: Role.REGION_ADMIN, label: areaChain[0]?.label ?? "Region", emoji: "🌍", tone: "bg-tangerine text-white" },
    { role: Role.DISTRICT_ADMIN, label: areaChain[1]?.label ?? "District", emoji: "🏙️", tone: "bg-bubblegum text-white" },
    { role: Role.CIRCUIT_ADMIN, label: areaChain[2]?.label ?? "Circuit", emoji: "🧭", tone: "bg-sky text-ink" },
    { role: Role.SCHOOL_ADMIN, label: areaChain[3]?.label ?? "School", emoji: "🏫", tone: "bg-mint text-white" },
    { role: Role.TEACHER, label: "Teachers", emoji: "👩‍🏫", tone: "bg-sunshine text-ink" },
    { role: Role.STUDENT, label: "Learners", emoji: "🧒", tone: "bg-bubblegum text-white" },
    { role: Role.PARENT, label: "Families", emoji: "👨‍👩‍👧", tone: "bg-grape text-white" },
  ];

  return (
    <>
      <PageHeader
        emoji={scope.emoji}
        title={`Welcome back, ${scope.name}!`}
        subtitle={`${ROLE_LABEL[scope.role]} · ${areaLabel}`}
        action={<AreaBadge compact />}
      />

      <Card tint="sunshine" className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-ink/60">📍 Your area in the GES chain</p>
            <p className="mt-1 text-lg font-black text-ink">{areaChain.map((node) => node.label).join(" › ") || "All regions"}</p>
          </div>
          <span className="rounded-2xl border-[3px] border-ink/10 bg-white px-4 py-2 text-sm font-black text-ink">
            {subjectCount} subjects available
          </span>
        </div>
      </Card>

      {scope.role === Role.STUDENT && (
        <section className="mt-6 overflow-hidden rounded-blob border-[3px] border-ink/10 bg-gradient-to-r from-grape via-bubblegum to-tangerine p-5 text-white shadow-soft sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-3xl bg-white text-4xl shadow-pop animate-float" aria-hidden>
                🦉
              </span>
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-white/80">The Jokpe Arcade</p>
                <h2 className="text-xl font-black sm:text-2xl">Ready to play, {firstName}?</h2>
                <p className="text-sm font-bold text-white/80">
                  Daily Quiz · Maths Memory · Spelling Bee · Science Trivia
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/20 px-3 py-1.5 text-xs font-black">⭐ {gameProfile?.xp ?? 0} XP</span>
              <span className="rounded-full bg-white/20 px-3 py-1.5 text-xs font-black">🔥 {gameProfile?.streak ?? 0} day streak</span>
              <LinkButton
                href={scope.subscriptionActive ? "/learning/games" : "/subscribe?reason=feature"}
                tone="sunshine"
              >
                {scope.subscriptionActive ? "🎮 Enter the arcade" : "📱 Unlock with Student Pass"}
              </LinkButton>
            </div>
          </div>
        </section>
      )}

      {nextInviteRole && (
        <Card tint="grape" className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-4xl animate-wiggle">🔗</span>
              <div>
                <p className="text-lg font-black text-ink">Grow the family tree</p>
                <p className="text-sm font-semibold text-ink/70">
                  Generate a 7-day link and automatically place the next admin in your area.
                </p>
              </div>
            </div>
            <LinkButton href="/invites" tone="sunshine">
              🔗 Invite {INVITE_EMOJI[nextInviteRole]} {INVITE_LABEL[nextInviteRole]}
            </LinkButton>
          </div>
        </Card>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard key={stat.label} {...stat} index={index} />
        ))}
      </div>

      <section className="mt-9">
        <h2 className="mb-4 text-xl font-black text-ink sm:text-2xl">🚀 Quick links</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {quickLinks.map((item, index) => (
            <LinkButton
              key={item.href}
              href={item.href}
              tone={TONES[index % TONES.length]}
              className="h-full w-full flex-col gap-1 py-4 text-center"
            >
              <span aria-hidden className="text-3xl">
                {item.emoji}
              </span>
              <span className="text-sm font-extrabold">{item.label}</span>
            </LinkButton>
          ))}
        </div>
      </section>

      <section className="mt-9 grid gap-6 lg:grid-cols-2">
        <Card tint="sky">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-black text-ink">📣 Latest announcements</h2>
            <LinkButton href="/announcements" tone="white" className="text-sm">
              See all →
            </LinkButton>
          </div>
          {announcements.length === 0 ? (
            <div className="mt-4">
              <EmptyState emoji="📭" message="No announcements for your area yet." />
            </div>
          ) : (
            <ul className="mt-5 space-y-3">
              {announcements.map((item) => (
                <li key={item.id} className="rounded-3xl border-[3px] border-ink/10 bg-white p-4">
                  <div className="flex items-start gap-3">
                    <span className="text-3xl" aria-hidden>
                      {item.emoji}
                    </span>
                    <div className="min-w-0">
                      <p className="font-black text-ink">{item.title}</p>
                      <p className="text-sm font-semibold text-ink/70">{item.body}</p>
                      <p className="mt-1 text-xs font-bold text-ink/50">
                        {item.author.emoji} {item.author.name} ·{" "}
                        {new Date(item.createdAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {isLearner ? (
          <Card tint="mint">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-black text-ink">🏆 My results</h2>
              <LinkButton href="/learning/results" tone="white" className="text-sm">
                Full report →
              </LinkButton>
            </div>
            {recentScores.length === 0 ? (
              <div className="mt-4">
                <EmptyState emoji="📊" message="No results have been published yet." />
              </div>
            ) : (
              <ul className="mt-5 space-y-3">
                {recentScores.map((score) => (
                  <li
                    key={score.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border-[3px] border-ink/10 bg-white px-4 py-3"
                  >
                    <span className="font-extrabold text-ink">
                      {score.subject.emoji} {score.subject.name}
                    </span>
                    <span className="rounded-full bg-grape px-3 py-1 font-black text-white">{score.value}%</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-sm font-bold text-ink/60">
              🇬🇭 19 GES curriculum lessons for your class + {resourceCount} shared resources are ready.
            </p>
          </Card>
        ) : (
          <Card tint="sunshine">
            <h2 className="text-xl font-black text-ink">💡 Today&apos;s focus</h2>
            <p className="mt-3 font-semibold text-ink/75">
              You are viewing <strong>{areaLabel}</strong> as <strong>{ROLE_LABEL[scope.role]}</strong>. Every
              number here comes from that area only.
            </p>
            <ul className="mt-4 space-y-2 text-sm font-bold text-ink/70">
              <li>✅ Keep attendance and scores up to date.</li>
              <li>📣 Share news with your community.</li>
              <li>👥 Invite the right people with the People page.</li>
            </ul>
            <div className="mt-5">
              <LinkButton href="/learning/resources" tone="ink">
                📚 Open resources
              </LinkButton>
            </div>
          </Card>
        )}
      </section>

      <section className="mt-9">
        <Card tint="white">
          <h2 className="text-xl font-black text-ink">🇬🇭 The Jokpe EduTrk family chain</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            Here is where you sit in the GES structure — your level is highlighted!
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {chain.map((node, index) => {
              const active = node.role === scope.role;
              return (
                <div key={node.role} className="flex items-center gap-2">
                  {index > 0 && <span aria-hidden className="font-black text-ink/30">→</span>}
                  <span
                    className={`max-w-[16rem] truncate rounded-2xl border-[3px] border-ink/10 px-3 py-2 text-xs font-extrabold sm:text-sm ${node.tone} ${
                      active ? "ring-4 ring-ink ring-offset-2" : "opacity-70"
                    }`}
                  >
                    <span aria-hidden className="mr-1">
                      {node.emoji}
                    </span>
                    {node.label}
                    {active && <span aria-hidden> ✨</span>}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </section>
    </>
  );
}
