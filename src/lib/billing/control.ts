/**
 * Developer subscription switches and entitlement precedence.
 * Pure so it can be unit-tested without a database and shared by the Control
 * Room, the session-state choke point and the payment initiation guard.
 */

export type GlobalSubscriptionMode = "NORMAL" | "ALL_ON" | "ALL_OFF";
export type StudentOverrideMode = "NONE" | "FORCE_ON" | "FORCE_OFF";
export type SubscriptionSource =
  | "PAID"
  | "GLOBAL_ON"
  | "GLOBAL_OFF"
  | "STUDENT_ON"
  | "STUDENT_OFF"
  | "SUSPENDED"
  | "NONE";

export function globalSubscriptionMode(forceEnabled: boolean | null | undefined): GlobalSubscriptionMode {
  if (forceEnabled === true) return "ALL_ON";
  if (forceEnabled === false) return "ALL_OFF";
  return "NORMAL";
}

/**
 * Precedence (highest first):
 * 1. Area suspension - a suspended area has no access to anything.
 * 2. Per-student developer override - lets the developer exempt one learner
 *    from either a global ALL_ON or ALL_OFF switch.
 * 3. Global developer switch - ON / OFF for every student.
 * 4. Paid 30-day pass - normal billing mode.
 */
export function resolveSubscriptionAccess(input: {
  globalMode: GlobalSubscriptionMode;
  override?: StudentOverrideMode | null;
  paidActive: boolean;
  suspended?: boolean;
}): { active: boolean; source: SubscriptionSource } {
  if (input.suspended) return { active: false, source: "SUSPENDED" };
  if (input.override === "FORCE_ON") return { active: true, source: "STUDENT_ON" };
  if (input.override === "FORCE_OFF") return { active: false, source: "STUDENT_OFF" };
  if (input.globalMode === "ALL_ON") return { active: true, source: "GLOBAL_ON" };
  if (input.globalMode === "ALL_OFF") return { active: false, source: "GLOBAL_OFF" };
  return input.paidActive ? { active: true, source: "PAID" } : { active: false, source: "NONE" };
}

/** Whether a learner should be allowed to start a new mobile-money payment. */
export function canPurchasePass(input: {
  globalMode: GlobalSubscriptionMode;
  override?: StudentOverrideMode | null;
}): { allowed: boolean; message?: string } {
  if (input.override === "FORCE_OFF") {
    return {
      allowed: false,
      message: "Subscriptions are switched off for your account by the developer. Core classes remain free.",
    };
  }
  if (input.override === "FORCE_ON") {
    return {
      allowed: false,
      message: "Your subscription is already switched on by the developer. No payment is needed.",
    };
  }
  if (input.globalMode === "ALL_OFF") {
    return {
      allowed: false,
      message: "Subscriptions are currently switched off for all students by the developer.",
    };
  }
  if (input.globalMode === "ALL_ON") {
    return {
      allowed: false,
      message: "Subscriptions are currently switched on for all students by the developer. No payment is needed.",
    };
  }
  return { allowed: true };
}

export const GLOBAL_MODE_LABEL: Record<GlobalSubscriptionMode, string> = {
  NORMAL: "Normal (paid 30-day passes)",
  ALL_ON: "ON for all students",
  ALL_OFF: "OFF for all students",
};

export const SUBSCRIPTION_SOURCE_LABEL: Record<SubscriptionSource, string> = {
  PAID: "Paid pass",
  GLOBAL_ON: "ON for all (developer)",
  GLOBAL_OFF: "OFF for all (developer)",
  STUDENT_ON: "ON for this student (developer)",
  STUDENT_OFF: "OFF for this student (developer)",
  SUSPENDED: "Area suspended",
  NONE: "No pass",
};
