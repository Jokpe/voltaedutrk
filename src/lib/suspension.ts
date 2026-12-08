import { cache } from "react";
import { prisma } from "@/lib/prisma";

export type AreaSuspension = {
  level: "REGION" | "DISTRICT" | "SCHOOL";
  name: string;
  reason: string | null;
  pending: boolean;
};

const areaSelect = {
  name: true,
  suspendedAt: true,
  suspendedReason: true,
} as const;

/**
 * Reads the live approval / suspension state of a user's area chain.
 *
 * Deliberately NOT trusted from the JWT: a Super Admin can suspend an area at
 * any moment, so the decision is checked against the database.
 */
export const getAreaSuspension = cache(async (userId: string): Promise<AreaSuspension | null> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      region: { select: { ...areaSelect, approved: true } },
      district: { select: areaSelect },
      school: { select: areaSelect },
    },
  });

  if (!user) return null;

  if (user.region) {
    if (!user.region.approved) {
      return {
        level: "REGION",
        name: user.region.name,
        reason: "This region is waiting for Super Admin approval.",
        pending: true,
      };
    }
    if (user.region.suspendedAt) {
      return {
        level: "REGION",
        name: user.region.name,
        reason: user.region.suspendedReason,
        pending: false,
      };
    }
  }

  if (user.district?.suspendedAt) {
    return {
      level: "DISTRICT",
      name: user.district.name,
      reason: user.district.suspendedReason,
      pending: false,
    };
  }

  if (user.school?.suspendedAt) {
    return {
      level: "SCHOOL",
      name: user.school.name,
      reason: user.school.suspendedReason,
      pending: false,
    };
  }

  return null;
});

export function suspensionHeading(suspension: AreaSuspension): string {
  if (suspension.pending) return `${suspension.name} is awaiting approval`;
  return `${suspension.name} is suspended`;
}

export function suspensionMessage(suspension: AreaSuspension): string {
  if (suspension.pending) {
    return "The Developer has not switched this region on yet. Once it is approved, everybody in the area can sign in normally.";
  }
  return `The Super Admin paused access for this ${suspension.level.toLowerCase()}. Your data is safe and nothing has been deleted.`;
}
