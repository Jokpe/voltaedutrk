import Link from "next/link";
import { redirect } from "next/navigation";
import { MoMoPaymentStatus, Role } from "@prisma/client";
import { Alert, Card, EmptyState, PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { requireScope } from "@/lib/scope";
import { getSessionState } from "@/lib/session-state";
import { SUBSCRIPTION_SOURCE_LABEL } from "@/lib/billing/control";
import { MOMO_NETWORKS, networkLabel, pesewasToGhs, subscriptionPricePesewas } from "@/lib/billing/config";
import { configuredNetworks } from "@/lib/billing/provider";
import { maskedPhone } from "@/lib/billing/service";
import { startPayment } from "@/app/subscribe-actions";

export const dynamic = "force-dynamic";

const statusLabel: Record<MoMoPaymentStatus, string> = {
  PENDING: "Waiting to send",
  INITIATED: "Approve on your phone",
  PAID: "Paid",
  FAILED: "Failed",
  EXPIRED: "Expired",
  REFUNDED: "Refunded",
};

export default async function SubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  // allowUnsubscribed prevents a redirect loop when the optional env paywall is
  // enabled and the developer has switched subscriptions OFF.
  const scope = await requireScope({ allowUnsubscribed: true });
  if (scope.role !== Role.STUDENT) redirect("/dashboard");
  const { reason } = await searchParams;

  const [state, payments] = await Promise.all([
    getSessionState(scope.id),
    prisma.moMoPayment.findMany({
      where: { userId: scope.id },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  let price: number | null = null;
  try {
    price = subscriptionPricePesewas();
  } catch {
    price = null;
  }
  const networks = configuredNetworks();
  const options = MOMO_NETWORKS.filter((item) => networks.includes(item.value));
  const subscription = await prisma.studentSubscription.findUnique({
    where: { userId: scope.id },
    select: { status: true, endsAt: true, startsAt: true },
  });
  const active = Boolean(state?.subscriptionActive);
  const source = state?.subscriptionSource ?? "NONE";
  const developerControlled =
    source === "GLOBAL_ON" || source === "GLOBAL_OFF" || source === "STUDENT_ON" || source === "STUDENT_OFF";

  return (
    <>
      <PageHeader
        emoji="📱"
        title="30-Day Student Pass"
        subtitle="Pay directly from your MTN, Telecel or AirtelTigo wallet. No card needed."
        action={
          <Link href="/learning/games" className="rounded-full bg-white px-3 py-1.5 text-xs font-black text-ink/60 shadow-pop">
            ← Back to Arcade
          </Link>
        }
      />

      {reason === "feature" && !active && !developerControlled && (
        <Alert kind="info">
          The Arcade is a paid extra. Core classes, results and attendance stay free — subscribe only if you want the games.
        </Alert>
      )}
      {developerControlled && active && (
        <Alert kind="success">
          {SUBSCRIPTION_SOURCE_LABEL[source]} — your Student Pass is switched ON. Enjoy the Arcade; no payment is needed.
        </Alert>
      )}
      {developerControlled && !active && (
        <Alert kind="info">
          {SUBSCRIPTION_SOURCE_LABEL[source]} — the developer has turned subscriptions off. Core classes, results
          and attendance remain free.
        </Alert>
      )}
      {active && !developerControlled && subscription && (
        <Alert kind="success">
          Your pass is active until {subscription.endsAt.toISOString().slice(0, 10)}. Enjoy the Arcade!
        </Alert>
      )}
      {price === null && !developerControlled && (
        <Alert kind="error">The subscription price has not been configured by the administrator yet.</Alert>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card tint="grape">
          <h2 className="text-2xl font-black text-ink">One month, one payment</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            GHS {price === null ? "—" : pesewasToGhs(price)} for 30 days from the moment your payment is confirmed.
          </p>
          {developerControlled ? (
            <div className="mt-5">
              <EmptyState
                emoji="🔧"
                message={
                  active
                    ? "Your Student Pass is managed by the developer. No payment is needed."
                    : "Subscriptions are currently managed by the developer."
                }
              />
              <div className="mt-4 text-center">
                <Link
                  href={active ? "/learning/games" : "/dashboard"}
                  className="inline-block rounded-full bg-white px-4 py-2 text-sm font-black text-ink shadow-pop"
                >
                  {active ? "🎮 Enter the Arcade →" : "← Back to dashboard"}
                </Link>
              </div>
            </div>
          ) : options.length === 0 ? (
            <div className="mt-5">
              <EmptyState emoji="📲" message="No mobile-money network is configured yet. Ask the administrator to add wallet credentials." />
            </div>
          ) : (
            <form action={startPayment} className="mt-5 grid gap-4">
              <label className="grid gap-1.5">
                <span className="text-sm font-black text-ink/70">Your network</span>
                <select
                  name="network"
                  required
                  defaultValue={options[0].value}
                  className="min-h-12 rounded-2xl border-[3px] border-ink/10 bg-white px-4 font-bold text-ink"
                >
                  {options.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1.5">
                <span className="text-sm font-black text-ink/70">Mobile-money number</span>
                <input
                  name="phone"
                  required
                  inputMode="numeric"
                  pattern="[0-9+ ]{10,16}"
                  placeholder="024 123 4567"
                  className="min-h-12 rounded-2xl border-[3px] border-ink/10 bg-white px-4 font-bold text-ink"
                />
                <span className="text-xs font-semibold text-ink/50">Use the wallet you will approve the prompt on.</span>
              </label>
              <button
                type="submit"
                disabled={price === null}
                className="inline-flex min-h-12 items-center justify-center rounded-2xl border-[3px] border-ink/10 bg-grape px-5 py-3 font-extrabold text-white shadow-pop disabled:opacity-50"
              >
                Send payment prompt
              </button>
            </form>
          )}
        </Card>

        <div className="grid gap-6">
          <Card tint="sky">
            <h3 className="text-lg font-black text-ink">How it works</h3>
            <ol className="mt-3 grid gap-3 text-sm font-semibold text-ink/70">
              <li>1. Choose your network and enter your Ghana wallet number.</li>
              <li>2. Approve the payment prompt on your phone within 15 minutes.</li>
              <li>3. Your 30-day pass starts automatically — no code to enter.</li>
            </ol>
          </Card>

          <Card>
            <h3 className="text-lg font-black text-ink">Your payments</h3>
            {payments.length === 0 ? (
              <p className="mt-2 text-sm font-semibold text-ink/55">No payments yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-ink/10">
                {payments.map((payment) => (
                  <li key={payment.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-black text-ink">{networkLabel(payment.network)} · {maskedPhone(payment.phone)}</p>
                      <p className="text-xs font-semibold text-ink/50">{payment.reference}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-ink/5 px-2.5 py-1 text-xs font-black text-ink/70">
                      {statusLabel[payment.status]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
