import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { JoinForm } from "@/components/JoinForm";
import { Card } from "@/components/ui";
import {
  INVITE_EMOJI, INVITE_LABEL, ROLE_FROM_SLUG, daysLeft, effectiveStatus,
} from "@/lib/invite";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function JoinPage({
  params,
}: {
  params: Promise<{ role: string; token: string }>;
}) {
  const { role: slug, token } = await params;
  const inviteRole = ROLE_FROM_SLUG[slug];
  const invite = await prisma.invite.findUnique({
    where: { token: token.toUpperCase() },
    include: {
      inviter: { select: { name: true, emoji: true } },
      region: { select: { name: true } },
      district: { select: { name: true } },
      circuit: { select: { name: true } },
      school: { select: { name: true } },
    },
  });

  const areaLabel =
    [
      invite?.region?.name,
      invite?.district?.name,
      invite?.circuit?.name,
      invite?.school?.name,
    ]
      .filter(Boolean)
      .join(" › ") || "the whole GES family";

  function blocked(message: string, emoji = "🚫") {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-10">
        <Card tint="sunshine" className="text-center">
          <BrandLogo variant="tagline" className="mx-auto mb-4 h-auto w-full max-w-[260px]" />
          <span className="text-6xl">{emoji}</span>
          <h1 className="mt-4 text-3xl font-black text-ink">Invite unavailable</h1>
          <p className="mt-3 font-semibold text-ink/70">{message}</p>
          <Link
            href="/login"
            className="mt-6 inline-flex min-h-12 items-center rounded-2xl border-[3px] border-ink/10 bg-grape px-6 py-3 font-black text-white shadow-pop"
          >
            🔑 Go to login
          </Link>
        </Card>
      </main>
    );
  }

  if (!invite) return blocked("We could not find that invite link. Double-check the code with the person who invited you.");
  if (!inviteRole || inviteRole !== invite.role)
    return blocked("This link was created for a different role. Ask your inviter for the correct link.");

  const status = effectiveStatus(invite.status, invite.expiresAt);
  if (status === "ACCEPTED")
    return blocked("This invite has already been accepted. Log in with the account that was created.", "✅");
  if (status === "DEACTIVATED")
    return blocked("This invite was switched off by the person who created it.", "⛔");
  if (status === "EXPIRED")
    return blocked("This invite expired after 7 days. Ask your inviter to generate a fresh link.", "⌛");

  const emoji = INVITE_EMOJI[inviteRole];
  const label = INVITE_LABEL[inviteRole];

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-7 sm:py-14">
      <Link href="/" className="flex items-center gap-2 self-start" aria-label="Jokpe EduTrk home">
        <BrandLogo priority className="h-14 w-auto" />
      </Link>

      <div className="mt-8 grid items-start gap-7 lg:grid-cols-[1fr_1.15fr]">
        <Card tint="sky">
          <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-black text-ink shadow-pop">
            🔗 Invitation · {invite.token}
          </span>
          <span className="mt-5 block text-6xl animate-float">{emoji}</span>
          <h1 className="mt-4 text-3xl font-black leading-tight text-ink sm:text-4xl">
            You&apos;ve been invited to be a <span className="text-grape">{label}</span>! 🎉
          </h1>
          <p className="mt-4 font-semibold text-ink/70">
            <strong>{invite.inviter.emoji} {invite.inviter.name}</strong> invited you to look after{" "}
            <strong className="text-grape">{areaLabel}</strong>.
          </p>
          {invite.message && (
            <p className="mt-4 rounded-2xl border-2 border-ink/10 bg-white px-4 py-3 text-sm font-bold text-ink/75">
              💬 “{invite.message}”
          </p>
          )}
          <div className="mt-6 grid grid-cols-2 gap-3 text-center">
            <div className="rounded-2xl border-[3px] border-ink/10 bg-sunshine/30 px-3 py-4">
              <p className="text-2xl font-black text-ink">⏳ {daysLeft(invite.expiresAt)}</p>
              <p className="text-xs font-black text-ink/60">days left</p>
            </div>
            <div className="rounded-2xl border-[3px] border-ink/10 bg-mint/20 px-3 py-4">
              <p className="text-2xl font-black text-ink">🔒 Auto</p>
              <p className="text-xs font-black text-ink/60">area assigned</p>
            </div>
          </div>
          <p className="mt-5 text-xs font-bold text-ink/50">
            🔐 This link is private. Once accepted it cannot be used again.
          </p>
        </Card>

        <Card tint="white">
          <h2 className="text-2xl font-black text-ink">Create your account</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            No codes to type — your place in the chain is filled in for you.
          </p>
          <JoinForm
            token={invite.token}
            slug={slug}
            roleLabel={label}
            areaLabel={areaLabel}
            lockedEmail={invite.email}
          />
        </Card>
      </div>
    </main>
  );
}
