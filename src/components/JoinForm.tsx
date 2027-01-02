"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { acceptInvite } from "@/app/actions";
import { Alert, Button, Field, inputClass } from "@/components/ui";

/** Public registration form shown on a valid invite link. */
export function JoinForm({
  token,
  slug,
  roleLabel,
  areaLabel,
  lockedEmail,
}: {
  token: string;
  slug: string;
  roleLabel: string;
  areaLabel: string;
  lockedEmail: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("token", token);
    formData.set("slug", slug);
    setError("");

    startTransition(async () => {
      const result = await acceptInvite(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const signedIn = await signIn("credentials", {
        email: result.email,
        password: String(formData.get("password") ?? ""),
        redirect: false,
      });
      if (signedIn?.error) {
        setError("Account created, but automatic sign-in failed. Please log in manually.");
        return;
      }
      window.location.href = "/dashboard";
    });
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="slug" value={slug} />

      <Field label="Your full name" htmlFor="join-name">
        <input id="join-name" name="name" required minLength={2} autoComplete="name" placeholder="e.g. Emefa Agbesi" className={inputClass} />
      </Field>

      <Field label="Email address" htmlFor="join-email">
        <input
          id="join-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={lockedEmail ?? ""}
          readOnly={Boolean(lockedEmail)}
          placeholder="you@jokpe-edu.gov.gh"
          className={`${inputClass} ${lockedEmail ? "opacity-70" : ""}`}
        />
      </Field>
      {lockedEmail && (
        <p className="-mt-2 text-xs font-bold text-ink/60">🔒 This invitation was sent to this address.</p>
      )}

      <Field label="Choose a password (8+ characters)" htmlFor="join-password">
        <input id="join-password" name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="Make it a good one! 🔐" className={inputClass} />
      </Field>

      {error && <Alert kind="error">🚫 {error}</Alert>}

      <Button type="submit" tone="grape" className="w-full text-lg" disabled={pending}>
        {pending ? "Setting up your area..." : `🚀 Join as ${roleLabel}`}
      </Button>

      <p className="text-center text-xs font-bold text-ink/50">
        You will be placed in <strong>{areaLabel}</strong> automatically. Already registered?{" "}
        <Link href="/login" className="text-grape underline decoration-2">Log in</Link>
      </p>
    </form>
  );
}
