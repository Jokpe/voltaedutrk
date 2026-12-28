import { ApprovalStatus, MoMoNetwork, MoMoPaymentStatus, Prisma, RegistrationSource, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAreaSuspension } from "@/lib/suspension";
import { queueOutbox } from "@/lib/outbox";
import {
  callbackSecretMatches,
  configuredNetworks,
  providerFor,
  type CallbackResult,
} from "@/lib/billing/provider";
import {
  PAYMENT_WINDOW_MINUTES,
  isMoMoNetwork,
  momoCallbackUrl,
  networkLabel,
  subscriptionPricePesewas,
} from "@/lib/billing/config";
import {
  canPurchasePass,
  globalSubscriptionMode,
  resolveSubscriptionAccess,
  type GlobalSubscriptionMode,
  type StudentOverrideMode,
  type SubscriptionSource,
} from "@/lib/billing/control";
import { displayPhone, maskPhone, normalizeGhanaPhone } from "@/lib/billing/phone";
import {
  newPaymentReference,
  newProviderReference,
  paymentExpiresAt,
  subscriptionEndsAt,
} from "@/lib/billing/reference";
import { prisma as auditPrisma } from "@/lib/prisma";

export type SubscriptionControlState = {
  globalMode: GlobalSubscriptionMode;
  globalReason: string | null;
  globalUpdatedAt: Date | null;
  override: StudentOverrideMode;
  overrideReason: string | null;
  overrideUpdatedAt: Date | null;
};

export type SubscriptionAccess = {
  active: boolean;
  endsAt: string | null;
  status: SubscriptionStatus | null;
  source: SubscriptionSource;
};

/** Reads the developer's global switch and this learner's override. */
export async function subscriptionControlFor(userId: string): Promise<SubscriptionControlState> {
  const [global, studentOverride] = await Promise.all([
    prisma.subscriptionControl.findUnique({ where: { key: "GLOBAL" } }),
    prisma.studentSubscriptionOverride.findUnique({
      where: { userId },
      select: { override: true, reason: true, updatedAt: true },
    }),
  ]);
  return {
    globalMode: globalSubscriptionMode(global?.forceEnabled),
    globalReason: global?.reason ?? null,
    globalUpdatedAt: global?.updatedAt ?? null,
    override: (studentOverride?.override ?? "NONE") as StudentOverrideMode,
    overrideReason: studentOverride?.reason ?? null,
    overrideUpdatedAt: studentOverride?.updatedAt ?? null,
  };
}

/**
 * The single entitlement lookup. Developer switches take precedence over paid
 * 30-day passes: per-student override, then global switch, then paid pass.
 * Suspended areas lose access immediately.
 */
export async function subscriptionAccess(userId: string): Promise<SubscriptionAccess> {
  const [sub, suspension, control] = await Promise.all([
    prisma.studentSubscription.findUnique({ where: { userId }, select: { status: true, endsAt: true } }),
    getAreaSuspension(userId),
    subscriptionControlFor(userId),
  ]);
  const paidActive = sub?.status === SubscriptionStatus.ACTIVE && sub.endsAt.getTime() > Date.now();
  const resolved = resolveSubscriptionAccess({
    globalMode: control.globalMode,
    override: control.override,
    paidActive,
    suspended: Boolean(suspension),
  });
  return {
    active: resolved.active,
    endsAt: sub?.endsAt.toISOString() ?? null,
    status: sub?.status ?? null,
    source: resolved.source,
  };
}

/** Called from the live session-state choke point so actions and pages agree. */
export async function subscriptionStateFor(userId: string, role: string): Promise<SubscriptionAccess> {
  // Subscription is a student-only product; skip the extra query for staff.
  if (role !== "STUDENT") return { active: false, endsAt: null, status: null, source: "NONE" };
  return subscriptionAccess(userId);
}

export type PaymentRedirect = { checkoutUrl: string | null; message: string };

/**
 * Creates the payment record BEFORE calling the network so a slow or lost
 * network response can be retried safely. On first use the network is asked to
 * prompt the payer; afterwards we return a page that polls our own status.
 */
export async function initiatePayment(
  userId: string,
  network: unknown,
  rawPhone: string
): Promise<PaymentRedirect> {
  if (!isMoMoNetwork(network)) throw new Error("Select MTN, Telecel or AirtelTigo.");
  const phone = normalizeGhanaPhone(rawPhone);
  if (!phone) throw new Error("Enter a valid Ghana phone number, e.g. 0241234567.");

  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, active: true, registrationSource: true, approvalStatus: true },
  });
  if (
    !account ||
    account.role !== "STUDENT" ||
    !account.active ||
    (account.registrationSource === RegistrationSource.SELF &&
      account.approvalStatus !== ApprovalStatus.APPROVED)
  ) {
    throw new Error("Only approved, active student accounts can subscribe.");
  }

  const purchase = canPurchasePass(await subscriptionControlFor(userId));
  if (!purchase.allowed) throw new Error(purchase.message ?? "Subscriptions are controlled by the developer.");

  const provider = providerFor(network);
  if (!provider) {
    throw new Error(
      `${networkLabel(network)} Mobile Money is not configured yet. Please choose a network that is available.`
    );
  }

  const price = subscriptionPricePesewas();
  const now = new Date();
  const reference = newPaymentReference(userId);
  const payment = await prisma.moMoPayment.create({
    data: {
      reference,
      userId,
      network,
      phone,
      amountPesewas: price,
      expiresAt: paymentExpiresAt(now, PAYMENT_WINDOW_MINUTES),
      status: MoMoPaymentStatus.PENDING,
    },
  });

  await auditPrisma.auditLog.create({
    data: { actorId: userId, actorName: "Student", action: "PAYMENT_INITIATED", summary: `${networkLabel(network)} payment ${reference} created.` },
  });

  try {
    const result = await provider.initiate({
      reference,
      providerReference: newProviderReference(),
      amountPesewas: price,
      currency: "GHS",
      phone,
      callbackUrl: momoCallbackUrl(network),
    });
    await prisma.moMoPayment.update({
      where: { id: payment.id },
      data: {
        status: MoMoPaymentStatus.INITIATED,
        providerReference: result.providerReference,
        providerStatus: result.providerStatus,
        initiatedAt: new Date(),
      },
    });
    return {
      checkoutUrl: `/subscribe/waiting/${reference}`,
      message: `Check your ${networkLabel(network)} wallet and approve the prompt for GHS ${(price / 100).toFixed(2)}.`,
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    await prisma.moMoPayment.update({
      where: { id: payment.id },
      data: { status: MoMoPaymentStatus.FAILED, failureReason: detail.slice(0, 500) },
    });
    await auditPrisma.auditLog.create({
      data: { actorId: userId, actorName: "Student", action: "PAYMENT_FAILED", summary: `${reference} could not be sent: ${detail.slice(0, 200)}` },
    });
    throw new Error("We could not contact the mobile-money network. Please try again.");
  }
}

/**
 * Re-queries the network before trusting a callback. The callback is only a
 * hint; this prevents a forged or stale callback from unlocking content.
 */
export async function confirmPayment(reference: string): Promise<{ paid: boolean; message: string }> {
  const payment = await prisma.moMoPayment.findUnique({ where: { reference } });
  if (!payment) return { paid: false, message: "Unknown payment reference." };
  if (payment.status === MoMoPaymentStatus.PAID) {
    const sub = await prisma.studentSubscription.findUnique({ where: { userId: payment.userId } });
    return { paid: sub?.paymentId === payment.id, message: sub?.paymentId === payment.id ? "Payment confirmed." : "Payment is being verified." };
  }
  if (
    payment.status === MoMoPaymentStatus.FAILED ||
    payment.status === MoMoPaymentStatus.EXPIRED ||
    payment.status === MoMoPaymentStatus.REFUNDED ||
    payment.expiresAt.getTime() < Date.now()
  ) {
    return { paid: false, message: "This payment request has expired. Please start again." };
  }
  if (!payment.providerReference) return { paid: false, message: "Waiting for the network to accept the request." };
  const provider = providerFor(payment.network);
  if (!provider) return { paid: false, message: "Payment provider unavailable." };

  try {
    const result = await provider.check(payment.providerReference);
    await recordPaymentEvent(payment.id, payment.network, "STATUS_POLL", result.rawStatus);
    if (result.status === "SUCCESSFUL") {
      await markPaid(payment.id, result.financialTransactionId, result.rawStatus, result.amountPesewas, result.currency);
      return { paid: true, message: "Payment confirmed." };
    }
    if (result.status === "FAILED") {
      await prisma.moMoPayment.update({
        where: { id: payment.id },
        data: { status: MoMoPaymentStatus.FAILED, providerStatus: result.rawStatus, failureReason: "Payer declined or request timed out." },
      });
      return { paid: false, message: "The payment was not completed. Please try again." };
    }
    return { paid: false, message: "Waiting for approval on your phone..." };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { paid: false, message: `Still waiting: ${detail.slice(0, 120)}` };
  }
}

/** Public webhook handler: authenticates, records the event, then verifies with the network. */
export async function handleCallback(
  network: MoMoNetwork,
  request: Request
): Promise<{ ok: boolean; status: number; message: string }> {
  if (!callbackSecretMatches(request)) return { ok: false, status: 401, message: "Invalid callback secret." };
  const provider = providerFor(network);
  if (!provider) return { ok: false, status: 503, message: "Provider not configured." };

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { ok: false, status: 400, message: "Invalid JSON." };
  }
  const parsed: CallbackResult | null = provider.parseCallback(body);
  if (!parsed?.reference) return { ok: false, status: 400, message: "Unrecognised callback." };

  const unique = await recordPaymentEvent(null, network, "CALLBACK", parsed.rawStatus, JSON.stringify(parsed).slice(0, 800), parsed.reference);
  if (!unique) return { ok: true, status: 200, message: "Duplicate event ignored." };

  const payment = await prisma.moMoPayment.findUnique({ where: { reference: parsed.reference } });
  if (!payment || payment.network !== network) {
    return { ok: false, status: 404, message: "Unknown payment." };
  }
  await prisma.moMoPayment.update({ where: { id: payment.id }, data: { providerStatus: parsed.rawStatus } });

  if (parsed.status === "SUCCESSFUL" && payment.providerReference) {
    try {
      const checked = await provider.check(payment.providerReference);
      if (checked.status === "SUCCESSFUL") {
        await markPaid(payment.id, parsed.financialTransactionId ?? checked.financialTransactionId, parsed.rawStatus, parsed.amountPesewas ?? checked.amountPesewas, parsed.currency ?? checked.currency);
      }
    } catch {
      // The poller will retry; do not fail the callback outright.
    }
  } else if (parsed.status === "FAILED") {
    await prisma.moMoPayment.update({
      where: { id: payment.id },
      data: { status: MoMoPaymentStatus.FAILED, failureReason: `Provider callback: ${parsed.rawStatus}` },
    });
  }
  return { ok: true, status: 200, message: "Callback accepted." };
}

/** Idempotent event ledger; returns false when this key was already recorded. */
async function recordPaymentEvent(
  paymentId: string | null,
  network: MoMoNetwork,
  kind: string,
  detail?: string,
  raw?: string,
  reference?: string | null
): Promise<boolean> {
  const eventKey = `${network}:${reference ?? paymentId ?? "unknown"}:${kind}:${detail ?? ""}:${raw ?? ""}`;
  try {
    await prisma.paymentEvent.create({
      data: { eventKey, provider: network, paymentId, kind, detail: (raw ?? detail ?? "").slice(0, 1000) },
    });
    return true;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return false;
    throw error;
  }
}

/**
 * Activates or renews a 30-day entitlement. The unique paymentId prevents the
 * same payment from ever being applied twice.
 */
async function markPaid(
  paymentId: string,
  financialTransactionId: string | undefined,
  rawStatus: string,
  amountPesewas?: number,
  currency?: string
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const payment = await tx.moMoPayment.findUnique({ where: { id: paymentId } });
    if (!payment || payment.status === MoMoPaymentStatus.PAID) return;

    await tx.moMoPayment.update({
      where: { id: paymentId },
      data: {
        status: MoMoPaymentStatus.PAID,
        providerReference: financialTransactionId ? financialTransactionId : payment.providerReference,
        providerStatus: rawStatus,
        paidAt: new Date(),
      },
    });

    const existing = await tx.studentSubscription.findUnique({ where: { userId: payment.userId } });
    const startsAt = new Date();
    if (existing && existing.paymentId === paymentId) return;
    // Renewals extend from the later of now or the current end date.
    const base = existing && existing.status === SubscriptionStatus.ACTIVE && existing.endsAt > startsAt ? existing.endsAt : startsAt;
    const endsAt = subscriptionEndsAt(base);
    await tx.studentSubscription.upsert({
      where: { userId: payment.userId },
      create: {
        userId: payment.userId,
        status: SubscriptionStatus.ACTIVE,
        plan: "MONTHLY_30_DAYS",
        amountPesewas: amountPesewas ?? payment.amountPesewas,
        currency: currency ?? payment.currency,
        startsAt,
        endsAt,
        paymentId,
      },
      update: {
        status: SubscriptionStatus.ACTIVE,
        plan: "MONTHLY_30_DAYS",
        amountPesewas: amountPesewas ?? payment.amountPesewas,
        currency: currency ?? payment.currency,
        startsAt,
        endsAt,
        paymentId,
        cancelledAt: null,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: payment.userId,
        actorName: "Mobile money webhook",
        action: "PAYMENT_PAID",
        summary: `Payment ${payment.reference} activated a 30-day subscription until ${endsAt.toISOString()}.`,
      },
    });
    const recipient = await tx.user.findUnique({
      where: { id: payment.userId },
      select: { email: true },
    });
    await queueOutbox(tx, [
      {
        eventKey: `subscription-activated:${payment.id}`,
        kind: "SUBSCRIPTION_ACTIVATED",
        recipientId: payment.userId,
        recipientEmail: recipient?.email ?? "",
        subject: "Your Jokpe EduTrk subscription is active",
        text: `Payment of GHS ${((amountPesewas ?? payment.amountPesewas) / 100).toFixed(2)} received. Your 30-day subscription runs until ${endsAt.toISOString().slice(0, 10)}.`,
      },
    ]);
  });
}

/** Scheduled sweep; mirrors the transfer JobLock pattern. */
export const SUBSCRIPTION_LOCK_KEY = "student_subscriptions";

export async function expireSubscriptions(): Promise<{ expired: number; refunded: number }> {
  const now = new Date();
  const until = new Date(now.getTime() + 5 * 60_000);
  // Ensure the row exists, then claim it atomically. Two schedulers firing at
  // once must not both believe they own the lease.
  await prisma.jobLock.upsert({
    where: { key: SUBSCRIPTION_LOCK_KEY },
    create: { key: SUBSCRIPTION_LOCK_KEY },
    update: {},
  });
  const claim = await prisma.jobLock.updateMany({
    where: {
      key: SUBSCRIPTION_LOCK_KEY,
      OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }],
    },
    data: { lockedUntil: until },
  });
  if (claim.count === 0) return { expired: 0, refunded: 0 };

  try {
    return await prisma.$transaction(async (tx) => {
      const expired = await tx.studentSubscription.updateMany({
        where: { status: SubscriptionStatus.ACTIVE, endsAt: { lte: now } },
        data: { status: SubscriptionStatus.EXPIRED },
      });
      const refunded = await tx.moMoPayment.updateMany({
        where: { status: MoMoPaymentStatus.INITIATED, expiresAt: { lte: now } },
        data: { status: MoMoPaymentStatus.EXPIRED, failureReason: "Payer did not approve in time." },
      });
      await tx.jobLock.update({
        where: { key: SUBSCRIPTION_LOCK_KEY },
        data: { lockedUntil: null, lastRunAt: new Date() },
      });
      return { expired: expired.count, refunded: refunded.count };
    });
  } finally {
    await prisma.jobLock
      .update({ where: { key: SUBSCRIPTION_LOCK_KEY }, data: { lockedUntil: null } })
      .catch(() => undefined);
  }
}

export function availableNetworks(): MoMoNetwork[] {
  return configuredNetworks();
}

export function describePhone(phone: string): string {
  return displayPhone(phone);
}

export function maskedPhone(phone: string): string {
  return maskPhone(phone);
}
