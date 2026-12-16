import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";
import { Card } from "@/components/ui";
import { findUsableResetToken } from "@/lib/password-reset";
import { getAreaSuspension } from "@/lib/suspension";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Choose a new password · Jokpe EduTrk",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

function Problem({
  emoji,
  title,
  message,
  action = "Send a new link",
  href = "/forgot-password",
}: {
  emoji: string;
  title: string;
  message: string;
  action?: string;
  href?: string;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-10">
      <Card tint="sunshine" className="text-center">
        <BrandLogo variant="tagline" className="mx-auto mb-4 h-auto w-full max-w-[260px]" />
        <span className="text-6xl" aria-hidden>{emoji}</span>
        <h1 className="mt-4 text-3xl font-black text-ink">{title}</h1>
        <p className="mt-3 font-semibold text-ink/70">{message}</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Link
            href={href}
            className="inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl border-[3px] border-ink/10 bg-grape px-5 py-3 font-extrabold text-white shadow-pop"
          >
            {action}
          </Link>
          <Link
            href="/login"
            className="inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl border-[3px] border-ink/10 bg-white px-5 py-3 font-extrabold text-ink shadow-pop"
          >
            ← Back to sign in
          </Link>
        </div>
      </Card>
    </main>
  );
}

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const record = await findUsableResetToken(token);

  if (!record) {
    return (
      <Problem
        emoji="⌛"
        title="This link has expired"
        message="Reset links work once and only for 45 minutes. Ask for a fresh one — it only takes a moment."
      />
    );
  }

  if (await getAreaSuspension(record.user.id)) {
    return (
      <Problem
        emoji="⛔"
        title="This area is paused"
        message="Passwords cannot be reset while a region, district or school is paused. Contact your GES office and try again once the area is restored."
        action="Contact support"
        href="mailto:support@jokpe-edu.gov.gh"
      />
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col px-4 py-8 sm:px-7">
      <Link href="/" className="flex items-center gap-2 self-start" aria-label="Jokpe EduTrk home">
        <BrandLogo priority className="h-14 w-auto" />
      </Link>

      <div className="mt-8 grid flex-1 items-start gap-7 lg:grid-cols-[1fr_1.05fr] lg:items-center">
        <Card tint="sky">
          <BrandLogo variant="tagline" className="mb-5 h-auto w-full max-w-[300px]" />
          <span className="text-5xl animate-wiggle" aria-hidden>🔐</span>
          <h1 className="mt-4 text-4xl font-black text-ink">Choose a new password</h1>
          <p className="mt-3 max-w-md text-base font-semibold leading-relaxed text-ink/70">
            This private link is only for you. When you save a new password, every other device
            signed in to this account is signed out.
          </p>
          <div className="mt-6 rounded-2xl border-2 border-ink/10 bg-white/70 px-4 py-3">
            <p className="text-sm font-extrabold text-ink">💡 Make it memorable and private</p>
            <p className="mt-1 text-xs font-bold text-ink/60">
              Use 8+ characters with at least three of: lowercase, uppercase, number, symbol. Do not reuse a password
              from another website.
            </p>
          </div>
        </Card>

        <Card tint="white">
          <h2 className="text-2xl font-black text-ink">🔑 New password</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            Type it twice so we know there are no typos.
          </p>
          <ResetPasswordForm
            token={token}
            name={record.user.name}
            email={record.user.email}
          />
        </Card>
      </div>
    </main>
  );
}
