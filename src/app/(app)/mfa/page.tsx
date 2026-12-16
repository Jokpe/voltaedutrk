import { AreaBadge } from "@/components/AreaBadge";
import { MfaPanel } from "@/components/MfaPanel";
import { Card, PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function MfaPage() {
  const scope = await requireScope();
  const user = await prisma.user.findUnique({
    where: { id: scope.id },
    select: { mfaEnabled: true, mfaEnrolledAt: true },
  });

  return (
    <>
      <PageHeader
        emoji="🔐"
        title="Two-factor authentication"
        subtitle="Add an extra lock to your account with an authenticator app."
        action={<AreaBadge compact />}
      />
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <Card tint="white">
          <h2 className="text-xl font-black text-ink">
            {user?.mfaEnabled ? "MFA is enabled" : "Set up MFA"}
          </h2>
          <p className="mt-2 text-sm font-bold text-ink/65">
            Use Google Authenticator, Microsoft Authenticator, Authy or any app that supports
            time-based 6-digit codes. Keep your phone safe: an administrator can reset MFA if you lose it.
          </p>
          <div className="mt-5">
            <MfaPanel
              enabled={Boolean(user?.mfaEnabled)}
              enrolledAt={user?.mfaEnrolledAt?.toISOString() ?? null}
            />
          </div>
        </Card>
        <Card tint="sky">
          <h2 className="text-xl font-black text-ink">Why use it?</h2>
          <ul className="mt-3 space-y-3 text-sm font-bold text-ink/70">
            <li>🔑 A stolen password alone cannot open your account.</li>
            <li>🏫 Protects learner records, scores and transfer approvals.</li>
            <li>⏱️ Codes change every 30 seconds and work only once per step.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
