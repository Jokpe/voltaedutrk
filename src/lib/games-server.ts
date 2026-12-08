import { GameType, Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  AVATARS, dayKey, displayName, badgesForIds, levelFor,
  type DailyLeader, type GameLeaderboards, type GameProfileSummary, type TopLearner,
} from "@/lib/games";
import type { Scope } from "@/lib/scope";

const NONE = "__none__";

export async function getGameProfile(userId: string): Promise<GameProfileSummary> {
  const profile = await prisma.gameProfile.findUnique({ where: { userId } });
  const xp = profile?.xp ?? 0;
  const level = levelFor(xp);
  return {
    xp,
    avatar: profile?.avatar ?? AVATARS[0].emoji,
    badgeIds: profile?.badges ?? [],
    badges: badgesForIds(profile?.badges ?? []),
    streak: profile?.streak ?? 0,
    plays: profile?.plays ?? 0,
    level: level.current.level,
    levelTitle: level.current.title,
    progress: level.progress,
    nextXp: level.next?.minXp ?? null,
  };
}

/**
 * Who may appear on the viewer's leaderboard. A learner sees only their own
 * class; a parent sees their children's classes; staff see their own area.
 * The returned user filter is always narrowed to the STUDENT role.
 */
async function studentScopeWhere(scope: Scope): Promise<Prisma.UserWhereInput> {
  switch (scope.role) {
    case Role.SUPER_ADMIN:
      return { role: Role.STUDENT };
    case Role.REGION_ADMIN:
      return {
        role: Role.STUDENT,
        school: { circuit: { district: { regionId: scope.regionId ?? NONE } } },
      };
    case Role.DISTRICT_ADMIN:
      return {
        role: Role.STUDENT,
        school: { circuit: { districtId: scope.districtId ?? NONE } },
      };
    case Role.CIRCUIT_ADMIN:
      return {
        role: Role.STUDENT,
        school: { circuitId: scope.circuitId ?? NONE },
      };
    case Role.SCHOOL_ADMIN:
      return { role: Role.STUDENT, schoolId: scope.schoolId ?? NONE };
    case Role.TEACHER:
      return {
        role: Role.STUDENT,
        schoolId: scope.schoolId ?? NONE,
        classId: { in: scope.classIds.length ? scope.classIds : [NONE] },
      };
    case Role.PARENT: {
      const children = scope.childIds.length
        ? await prisma.user.findMany({
            where: { id: { in: scope.childIds } },
            select: { schoolId: true, classId: true },
          })
        : [];
      const pairs = children
        .filter((child): child is { schoolId: string; classId: string } =>
          Boolean(child.schoolId && child.classId)
        )
        .map((child) => ({ schoolId: child.schoolId, classId: child.classId }));
      return pairs.length
        ? { role: Role.STUDENT, OR: pairs }
        : { role: Role.STUDENT, id: NONE };
    }
    default:
      return {
        role: Role.STUDENT,
        schoolId: scope.schoolId ?? NONE,
        classId: scope.classId ?? NONE,
      };
  }
}

export async function getGameLeaderboards(
  scope: Scope,
  limit = 8
): Promise<GameLeaderboards> {
  const userWhere = await studentScopeWhere(scope);
  const today = dayKey();

  const [profiles, plays] = await Promise.all([
    prisma.gameProfile.findMany({
      where: { user: userWhere },
      orderBy: [{ xp: "desc" }, { updatedAt: "asc" }],
      take: limit,
      include: {
        user: {
          select: { id: true, name: true, class: { select: { name: true } } },
        },
      },
    }),
    prisma.gamePlay.findMany({
      where: { game: GameType.DAILY_QUIZ, dayKey: today, user: userWhere },
      orderBy: [{ points: "desc" }, { createdAt: "asc" }],
      take: 40,
      include: {
        user: {
          select: { id: true, name: true, gameProfile: { select: { avatar: true } } },
        },
      },
    }),
  ]);

  const daily: DailyLeader[] = [];
  const seen = new Set<string>();
  for (const play of plays) {
    if (seen.has(play.userId)) continue;
    seen.add(play.userId);
    daily.push({
      rank: daily.length + 1,
      userId: play.userId,
      name: displayName(play.user.name),
      avatar: play.user.gameProfile?.avatar ?? AVATARS[0].emoji,
      points: play.points,
      correct: play.correct,
      total: play.total,
    });
    if (daily.length >= limit) break;
  }

  const top: TopLearner[] = profiles.map((profile, index) => ({
    rank: index + 1,
    userId: profile.userId,
    name: displayName(profile.user.name),
    avatar: profile.avatar,
    xp: profile.xp,
    streak: profile.streak,
    className: profile.user.class?.name ?? null,
  }));

  return { top, daily };
}
