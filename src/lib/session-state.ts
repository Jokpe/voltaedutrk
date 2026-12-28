import { cache } from "react";
import { ApprovalStatus, RegistrationSource, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { subscriptionStateFor } from "@/lib/billing/service";
import type { SubscriptionSource } from "@/lib/billing/control";

/**
 * Live account state for a signed-in user. Reading it on every server render
 * means a password reset, suspension, role change, class assignment or student
 * transfer takes effect immediately instead of waiting for the JWT to expire.
 */
export type SessionState = {
  active: boolean;
  sessionVersion: number;
  name: string;
  email: string;
  emoji: string;
  role: Role;
  regionId: string | null;
  districtId: string | null;
  circuitId: string | null;
  schoolId: string | null;
  classId: string | null;
  classIds: string[];
  childIds: string[];
  registrationSource: RegistrationSource;
  approvalStatus: ApprovalStatus;
  subscriptionActive: boolean;
  subscriptionEndsAt: string | null;
  subscriptionSource: SubscriptionSource;
};

export const getSessionState = cache(async (userId: string): Promise<SessionState | null> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      active: true,
      sessionVersion: true,
      name: true,
      email: true,
      emoji: true,
      role: true,
      regionId: true,
      districtId: true,
      circuitId: true,
      schoolId: true,
      classId: true,
      teacherClasses: { select: { classId: true } },
      children: { select: { studentId: true } },
      registrationSource: true,
      approvalStatus: true,
    },
  });
  if (!user) return null;
  const subscription = await subscriptionStateFor(userId, user.role);
  return {
    active: user.active,
    sessionVersion: user.sessionVersion,
    name: user.name,
    email: user.email,
    emoji: user.emoji,
    role: user.role,
    regionId: user.regionId,
    districtId: user.districtId,
    circuitId: user.circuitId,
    schoolId: user.schoolId,
    classId: user.classId,
    classIds: user.teacherClasses.map((link) => link.classId),
    childIds: user.children.map((link) => link.studentId),
    registrationSource: user.registrationSource,
    approvalStatus: user.approvalStatus,
    subscriptionActive: subscription.active,
    subscriptionEndsAt: subscription.endsAt,
    subscriptionSource: subscription.source,
  };
});

export function sessionIsCurrent(
  state: SessionState | null,
  tokenVersion: number | null | undefined
): boolean {
  if (!state || !state.active) return false;
  return state.sessionVersion === (tokenVersion ?? 0);
}
