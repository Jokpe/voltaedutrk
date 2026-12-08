"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { BrandLogo } from "@/components/BrandLogo";
import { Button, Card, inputClass, labelClass } from "@/components/ui";

const DEMO_ACCOUNTS = [
  { label: "👑 Super Admin", email: "super@jokpe-edu.gov.gh" },
  { label: "🌍 Volta Region", email: "region@jokpe-edu.gov.gh" },
  { label: "🏙️ Jokpe Municipal", email: "district@jokpe-edu.gov.gh" },
  { label: "🧭 Jokpe Central", email: "circuit@jokpe-edu.gov.gh" },
  { label: "🏫 Headteacher", email: "school@jokpe-edu.gov.gh" },
  { label: "👩‍🏫 Teacher", email: "teacher1@jokpe-edu.gov.gh" },
  { label: "🧒 Student", email: "student1@jokpe-edu.gov.gh" },
  { label: "👨‍👩‍👧 Parent", email: "parent1@jokpe-edu.gov.gh" },
  { label: "🌍 Other region", email: "accra-region@jokpe-edu.gov.gh" },
];

export default function LoginPage() {
  const [email, setEmail] = useState("region@jokpe-edu.gov.gh");
  const [password, setPassword] = useState("Volta123!");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const result = await signIn("credentials", { email, password, redirect: false });
    if (result?.error) {
      setError("That email or password did not work. Try a demo account below.");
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

      <div className="mt-8 grid flex-1 items-start gap-8 lg:grid-cols-[1fr_1.15fr] lg:items-center">
        <Card tint="sky">
          <BrandLogo variant="tagline" className="mb-5 h-auto w-full max-w-[300px]" />
          <span className="text-5xl animate-wiggle">👋</span>
          <h1 className="mt-4 text-4xl font-black text-ink">Welcome back!</h1>
          <p className="mt-2 font-semibold text-ink/70">
            Pick a demo account to explore a different level of the GES chain. Volta Region is the
            prioritised example.
          </p>
          <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => {
                  setEmail(account.email);
                  setPassword("Volta123!");
                  setError("");
                }}
                className={`rounded-2xl border-[3px] px-3 py-2.5 text-left text-sm font-extrabold transition ${
                  email === account.email
                    ? "border-grape bg-grape text-white shadow-pop"
                    : "border-ink/10 bg-white text-ink hover:bg-sunshine/25"
                }`}
              >
                {account.label}
                <span className="block truncate text-[10px] font-bold opacity-70">{account.email}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card tint="white">
          <h2 className="text-2xl font-black text-ink">🔑 Log in</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">Demo password for every account: Volta123!</p>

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
                placeholder="you@jokpe-edu.gov.gh"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="password">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={inputClass}
              />
            </div>
            {error && (
              <p className="rounded-2xl border-2 border-bubblegum bg-bubblegum/15 px-4 py-3 text-sm font-bold text-ink">
                {error}
              </p>
            )}
            <Button type="submit" tone="grape" className="w-full text-lg" disabled={busy}>
              {busy ? "Opening the door…" : "🚀 Let's go!"}
            </Button>
          </form>
        </Card>
      </div>
    </main>
  );
}
