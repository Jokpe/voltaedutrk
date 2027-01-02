"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { resetPassword } from "@/app/password-actions";
import { Alert, Button, Field, inputClass } from "@/components/ui";

export function ResetPasswordForm({
  token,
  name,
  email,
}: {
  token: string;
  name: string;
  email: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [signInFailed, setSignInFailed] = useState(false);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("token", token);
    const password = String(formData.get("password") ?? "");
    setError("");

    startTransition(async () => {
      try {
        const result = await resetPassword(formData);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setDone(true);

        // A fresh session is safer and nicer than asking them to type the new
        // password again on the login page.
        const signedIn = await signIn("credentials", {
          email,
          password,
          redirect: false,
        });
        if (signedIn?.error) {
          setSignInFailed(true);
          return;
        }
        window.location.href = "/dashboard";
      } catch {
        setError("The password could not be changed. Please ask for a fresh link.");
      }
    });
  }

  if (done) {
    return (
      <div className="mt-6 space-y-4">
        <Alert kind="success">
          <span className="text-2xl" aria-hidden>✅</span>
          <p className="mt-2">
            Your password has been changed. Every other device was signed out of your account.
          </p>
        </Alert>

        {signInFailed && (
          <p className="text-sm font-semibold text-ink/60">
            Automatic sign-in did not work, but your new password is saved. Please sign in manually.
          </p>
        )}

        <Link
          href="/login"
          className="inline-flex min-h-12 w-full items-center justify-center rounded-2xl border-[3px] border-ink/10 bg-grape px-5 py-3 font-extrabold text-white shadow-pop"
        >
          🔑 Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <div className="rounded-2xl border-2 border-ink/10 bg-sky/15 px-4 py-3 text-sm font-bold text-ink/70">
        👋 Hello <strong>{name}</strong>. Choose a new password for <strong>{email}</strong>.
      </div>

      <Field label="New password (8+ characters)" htmlFor="reset-password">
        <input
          id="reset-password"
          name="password"
          type="password"
          required
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
          placeholder="Make it something only you know 🔐"
          className={inputClass}
        />
      </Field>

      <Field label="Confirm new password" htmlFor="reset-confirm">
        <input
          id="reset-confirm"
          name="confirm"
          type="password"
          required
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
          placeholder="Type it again"
          className={inputClass}
        />
      </Field>

      {error && <Alert kind="error">🚫 {error}</Alert>}

      <Button type="submit" tone="grape" className="w-full text-lg" disabled={pending}>
        {pending ? "Saving..." : "🔐 Save new password"}
      </Button>

      <p className="text-center text-xs font-bold text-ink/50">
        This link works once and expires 45 minutes after it was created.
      </p>
    </form>
  );
}
