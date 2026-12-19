import { randomBytes, randomUUID } from "node:crypto";
import { SUBSCRIPTION_DAYS } from "@/lib/billing/config";

/**
 * Our own idempotency key. It is short, has no spaces (some networks reject
 * those) and is safe to show to the student as a receipt reference.
 */
export function newPaymentReference(userId: string): string {
  const suffix = userId.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase() || "STUDENT";
  return `JMS-${suffix}-${randomBytes(5).toString("hex").toUpperCase()}`;
}

/** MTN expects a UUID for X-Reference-Id on RequestToPay. */
export function newProviderReference(): string {
  return randomUUID();
}

export function subscriptionEndsAt(from: Date): Date {
  const end = new Date(from.getTime());
  end.setUTCDate(end.getUTCDate() + SUBSCRIPTION_DAYS);
  return end;
}

export function paymentExpiresAt(from: Date, minutes: number): Date {
  return new Date(from.getTime() + minutes * 60_000);
}
