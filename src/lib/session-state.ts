import { cache } from "react";
import { prisma } from "@/lib/prisma";

export type SessionState = {
  active: boolean;
  sessionVersion: number;
};

/**
 * Live account state for a signed-in user. A password reset increments
 * `sessionVersion`, which makes every JWT issued before the reset stale even
 * though the cookie itself has not expired.
 */
export const getSessionState = cache(async (userId: string): Promise<SessionState | null> => {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { active: true, sessionVersion: true },
  });
});

export function sessionIsCurrent(
  state: SessionState | null,
  tokenVersion: number | null | undefined
): boolean {
  if (!state || !state.active) return false;
  return state.sessionVersion === (tokenVersion ?? 0);
}
