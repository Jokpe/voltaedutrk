"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { BrandLogo } from "@/components/BrandLogo";
import { Button, Card, inputClass, labelClass } from "@/components/ui";

type DemoAccount = { label: string; email: string; note?: string };

// Production installs hide demo credentials unless explicitly enabled for a
// training deployment. Development keeps the documented demos.
const SHOW_DEMO_ACCOUNTS =
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS === "true";

const LEARNER_DEMOS: DemoAccount[] = [
  { label: "🧒 Student", email: "student1@jokpe-edu.gov.gh", note: "Learner account" },
  { label: "👨‍👩‍👧 Parent", email: "parent1@jokpe-edu.gov.gh", note: "Parent / guardian" },
];

const STAFF_DEMOS: DemoAccount[] = [
  { label: "👩‍🏫 Teacher", email: "teacher1@jokpe-edu.gov.gh" },
  { label: "🏫 Headteacher", email: "school@jokpe-edu.gov.gh" },
  { label: "🧭 Circuit Admin", email: "circuit@jokpe-edu.gov.gh" },
  { label: "🏙️ District Admin", email: "district@jokpe-edu.gov.gh" },
  { label: "🌍 Region Admin", email: "region@jokpe-edu.gov.gh" },
  { label: "🌍 Other Region (test)", email: "accra-region@jokpe-edu.gov.gh" },
  { label: "👑 Super Admin", email: "super@jokpe-edu.gov.gh" },
];

function LoginContent() {
  const searchParams = useSearchParams();
  const sessionExpired = searchParams.get("expired") === "1";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaRequired, setMfaRequired] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const [showStaffDemo, setShowStaffDemo] = useState(false);

  function pickDemo(account: DemoAccount) {
    setEmail(account.email);
    setPassword("Volta123!");
    setError("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const result = await signIn("credentials", {
      email,
      password,
      mfaCode,
      redirect: false,
    });
    if (result?.error === "PENDING_APPROVAL") {
      setError("Your account is waiting for admin approval. Please try again after it is approved.");
      setBusy(false);
      return;
    }
    if (result?.error === "REGISTRATION_REJECTED") {
      setError("Your registration was not approved. Please contact your school administrator.");
      setBusy(false);
      return;
    }
    if (result?.error === "MFA_REQUIRED") {
      setMfaRequired(true);
      setError("Enter the 6-digit code from your authenticator app.");
      setBusy(false);
      return;
    }
    if (result?.error === "MFA_INVALID") {
      setMfaRequired(true);
      setError("That code did not work. Wait for the next code and try again.");
      setBusy(false);
      return;
    }
    if (result?.error === "MFA_TOO_MANY_ATTEMPTS") {
      setMfaRequired(true);
      setError("Too many incorrect codes. Try again later or ask an administrator to reset MFA.");
      setBusy(false);
      return;
    }
    if (result?.error) {
      setMfaRequired(false);
      setError("That email or password did not work. Check your details and try again.");
      setBusy(false);
      return;
    }
    window.location.href = "/dashboard";
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-8 sm:px-7">
      <Link href="/" className="flex items-center gap-2 self-start" aria-label="Jokpe EduTrk home">
        <BrandLogo priority className="h-14 w-auto" />
      </Link>

      <div className="mt-8 grid flex-1 items-start gap-8 lg:grid-cols-[1fr_1.05fr] lg:items-center">
        <Card tint="sky">
          <BrandLogo variant="tagline" className="mb-5 h-auto w-full max-w-[300px]" />
          <span className="text-5xl animate-wiggle">👋</span>
          <h1 className="mt-4 text-4xl font-black text-ink">Welcome back!</h1>
          <p className="mt-3 max-w-md text-base font-semibold leading-relaxed text-ink/70">
            Sign in with the account given to you by your school or GES office.
            Your dashboard is personal to you.
          </p>
          <div className="mt-6 space-y-3">
            <div className="rounded-2xl border-2 border-ink/10 bg-white/70 px-4 py-3">
              <p className="text-sm font-extrabold text-ink">🔒 Your own account only</p>
              <p className="mt-1 text-xs font-bold text-ink/60">
                Do not use another person&apos;s account. If you need access, ask your school or administrator.
              </p>
            </div>
            <div className="rounded-2xl border-2 border-ink/10 bg-white/70 px-4 py-3">
              <p className="text-sm font-extrabold text-ink">🧭 One sign-in, the right dashboard</p>
              <p className="mt-1 text-xs font-bold text-ink/60">
                After you sign in, Jokpe EduTrk takes you to the dashboard for your role automatically.
              </p>
            </div>
          </div>
        </Card>

        <Card tint="white">
          <h2 className="text-2xl font-black text-ink">🔑 Sign in</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            Enter your school email and password.
          </p>

          {sessionExpired && (
            <div className="mt-4 rounded-2xl border-2 border-sunshine bg-sunshine/20 px-4 py-3 text-sm font-bold text-ink">
              🔐 Your password was changed, so older sessions were signed out. Please sign in with
              your new password.
            </div>
          )}

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label className={labelClass} htmlFor="email">
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={inputClass}
                placeholder="you@school.edu.gh"
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-3">
                <label className={labelClass} htmlFor="password">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="mb-1.5 text-xs font-extrabold text-grape underline decoration-2 underline-offset-2 hover:text-grape/80"
                >
                  Forgot password?
                </Link>
                <Link
                  href="/register/student"
                  className="mb-1.5 ml-3 text-xs font-extrabold text-mint underline decoration-2 underline-offset-2 hover:text-mint/80"
                >
                  New student? Create account
                </Link>
              </div>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={inputClass}
                placeholder="Enter your password"
              />
            </div>
            {mfaRequired && (
              <div>
                <label className={labelClass} htmlFor="mfa-code">
                  Authenticator code
                </label>
                <input
                  id="mfa-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={mfaCode}
                  onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  className={inputClass}
                  placeholder="123456"
                />
              </div>
            )}
            {error && (
              <p role="alert" className="rounded-2xl border-2 border-bubblegum bg-bubblegum/15 px-4 py-3 text-sm font-bold text-ink">
                {error}
              </p>
            )}
            <Button type="submit" tone="grape" className="w-full text-lg" disabled={busy}>
              {busy ? "Opening the door…" : "🚀 Sign in"}
            </Button>
          </form>

          {SHOW_DEMO_ACCOUNTS && (
          <div className="mt-6 border-t-2 border-ink/10 pt-4">
            <button
              type="button"
              onClick={() => setShowDemo((value) => !value)}
              className="text-sm font-extrabold text-ink/55 underline decoration-2 underline-offset-2 hover:text-grape"
              aria-expanded={showDemo}
              aria-controls="demo-access"
            >
              {showDemo ? "Hide demo access" : "Need a demo account?"}
            </button>

            {showDemo && (
              <div
                id="demo-access"
                className="mt-4 rounded-2xl border-2 border-ink/10 bg-sunshine/10 p-4"
              >
                <p className="text-sm font-black text-ink">Demo access (for testers only)</p>
                <p className="mt-1 text-xs font-bold text-ink/60">
                  Use these only for testing or training. Real users should sign in with their own account.
                  Demo password: <span className="font-black text-ink/80">Volta123!</span>
                </p>

                <div className="mt-4">
                  <p className="mb-2 text-xs font-black uppercase tracking-wide text-ink/50">
                    Learner / parent demos
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {LEARNER_DEMOS.map((account) => (
                      <button
                        key={account.email}
                        type="button"
                        onClick={() => pickDemo(account)}
                        className={`rounded-2xl border-[3px] px-3 py-2.5 text-left text-sm font-extrabold transition ${
                          email === account.email
                            ? "border-grape bg-grape text-white shadow-pop"
                            : "border-ink/10 bg-white text-ink hover:bg-sunshine/25"
                        }`}
                      >
                        {account.label}
                        {account.note && (
                          <span className="block text-[10px] font-bold opacity-70">{account.note}</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 border-t border-ink/10 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowStaffDemo((value) => !value)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-1 py-1 text-left text-xs font-black text-ink/60 hover:text-ink"
                    aria-expanded={showStaffDemo}
                    aria-controls="staff-demo-access"
                  >
                    <span>🔒 Staff &amp; admin demos (authorized testers)</span>
                    <span aria-hidden="true">{showStaffDemo ? "▲" : "▼"}</span>
                  </button>

                  {showStaffDemo && (
                    <div id="staff-demo-access" className="mt-3">
                      <p className="mb-3 rounded-xl border border-bubblegum/30 bg-bubblegum/10 px-3 py-2 text-[11px] font-bold text-ink/70">
                        Authorized testing only. These accounts can view or manage other people&apos;s data.
                        Do not use them unless you are testing that role.
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {STAFF_DEMOS.map((account) => (
                          <button
                            key={account.email}
                            type="button"
                            onClick={() => pickDemo(account)}
                            className={`rounded-2xl border-2 px-3 py-2 text-left text-xs font-extrabold transition ${
                              email === account.email
                                ? "border-grape bg-grape text-white"
                                : "border-ink/10 bg-white text-ink/80 hover:bg-ink/5"
                            }`}
                          >
                            {account.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          )}
        </Card>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-screen place-items-center px-4">
          <p className="font-black text-ink/60">Loading sign in…</p>
        </main>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
