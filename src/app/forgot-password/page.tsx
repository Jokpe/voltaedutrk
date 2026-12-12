import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";
import { Card } from "@/components/ui";

export const metadata: Metadata = {
  title: "Forgot password · Jokpe EduTrk",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-8 sm:px-7">
      <Link href="/" className="flex items-center gap-2 self-start" aria-label="Jokpe EduTrk home">
        <BrandLogo priority className="h-14 w-auto" />
      </Link>

      <div className="mt-8 grid flex-1 items-start gap-7 lg:grid-cols-[1fr_1.05fr] lg:items-center">
        <Card tint="sky">
          <BrandLogo variant="tagline" className="mb-5 h-auto w-full max-w-[300px]" />
          <span className="text-5xl animate-float" aria-hidden>🔑</span>
          <h1 className="mt-4 text-4xl font-black text-ink">Forgot your password?</h1>
          <p className="mt-3 max-w-md text-base font-semibold leading-relaxed text-ink/70">
            It happens to everyone. Enter the email address your school gave you and we will send a
            private one-time link to choose a new password.
          </p>
          <div className="mt-6 space-y-3">
            <div className="rounded-2xl border-2 border-ink/10 bg-white/70 px-4 py-3">
              <p className="text-sm font-extrabold text-ink">🔒 We never email a password</p>
              <p className="mt-1 text-xs font-bold text-ink/60">
                The link lets you choose your own password. It expires after 45 minutes and works once.
              </p>
            </div>
            <div className="rounded-2xl border-2 border-ink/10 bg-white/70 px-4 py-3">
              <p className="text-sm font-extrabold text-ink">🧑‍🏫 No email access?</p>
              <p className="mt-1 text-xs font-bold text-ink/60">
                Your headteacher or GES office can create a one-time reset link for you from the People page.
              </p>
            </div>
          </div>
        </Card>

        <Card tint="white">
          <h2 className="text-2xl font-black text-ink">📧 Send a reset link</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            Use the email address on your Jokpe EduTrk account.
          </p>
          <ForgotPasswordForm />
        </Card>
      </div>
    </main>
  );
}
