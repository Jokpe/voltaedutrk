"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  requestPasswordReset,
  type RequestResetResult,
} from "@/app/password-actions";
import { Alert, Button, Field, inputClass } from "@/components/ui";

export function ForgotPasswordForm() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<RequestResetResult | null>(null);
  const [error, setError] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError("");
    setResult(null);

    startTransition(async () => {
      try {
        const response = await requestPasswordReset(formData);
        if (!response.ok) {
          setError(response.message);
          return;
        }
        setResult(response);
      } catch {
        setError("Something went wrong. Please try again in a moment.");
      }
    });
  }

  if (result) {
    return (
      <div className="mt-6 space-y-4">
        <Alert kind="success">
          <span className="text-2xl" aria-hidden>📬</span>
          <p className="mt-2">{result.message}</p>
        </Alert>

        {!result.emailConfigured && (
          <div className="rounded-2xl border-2 border-ink/10 bg-sunshine/15 px-4 py-3 text-sm font-bold text-ink/70">
            💡 A headteacher, circuit, district or region admin can create a one-time link for you
            from the <strong>People</strong> page. The link works once and expires after 45 minutes.
          </div>
        )}

        {result.emailConfigured && !result.delivered && (
          <div className="rounded-2xl border-2 border-ink/10 bg-sky/15 px-4 py-3 text-sm font-bold text-ink/70">
            💡 No email? Ask your school administrator to create a one-time reset link for you.
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Link
            href="/login"
            className="inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl border-[3px] border-ink/10 bg-grape px-5 py-3 font-extrabold text-white shadow-pop"
          >
            - Back to sign in
          </Link>
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setError("");
            }}
            className="inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl border-[3px] border-ink/10 bg-white px-5 py-3 font-extrabold text-ink shadow-pop"
          >
            Try another email
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <Field label="Email address" htmlFor="forgot-email">
        <input
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@school.edu.gh"
          className={inputClass}
        />
      </Field>

      <p className="text-xs font-semibold leading-relaxed text-ink/55">
        We will email a one-time link. For security, we show the same message whether or not the
        address has an account.
      </p>

      {error && <Alert kind="error">🚫 {error}</Alert>}

      <Button type="submit" tone="grape" className="w-full text-lg" disabled={pending}>
        {pending ? "Checking..." : "📧 Send reset link"}
      </Button>

      <p className="text-center text-xs font-bold text-ink/50">
        Remembered it?{" "}
        <Link href="/login" className="text-grape underline decoration-2">
          Sign in
        </Link>
      </p>
    </form>
  );
}
