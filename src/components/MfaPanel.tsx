"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  beginMfaEnrollment,
  confirmMfaEnrollment,
  disableMfa,
} from "@/app/mfa-actions";
import { Alert, Button, inputClass, labelClass } from "@/components/ui";

type Setup = { secret: string; uri: string };

export function MfaPanel({ enabled, enrolledAt }: { enabled: boolean; enrolledAt: string | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  function begin() {
    setMessage(null);
    setFailed(false);
    startTransition(async () => {
      const result = await beginMfaEnrollment();
      if (result.ok) {
        setSetup({ secret: result.secret, uri: result.uri });
        setMessage("Enter this secret in your authenticator app, then type the 6-digit code below.");
      } else {
        setFailed(true);
        setMessage(result.error);
      }
    });
  }

  function confirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setFailed(false);
    startTransition(async () => {
      const data = new FormData(event.currentTarget);
      const result = await confirmMfaEnrollment(data);
      if (result.ok) {
        setSetup(null);
        setCode("");
        setMessage("Two-factor authentication is on. Use your authenticator code at the next sign-in.");
        router.refresh();
      } else {
        setFailed(true);
        setMessage(result.error);
      }
    });
  }

  function disable(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setFailed(false);
    startTransition(async () => {
      const result = await disableMfa(new FormData(event.currentTarget));
      if (result.ok) {
        setPassword("");
        setCode("");
        setMessage("Two-factor authentication is off.");
        router.refresh();
      } else {
        setFailed(true);
        setMessage(result.error);
      }
    });
  }

  return (
    <div className="space-y-4">
      {message && <Alert kind={failed ? "error" : "success"}>{message}</Alert>}

      {enabled ? (
        <form onSubmit={disable} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="mfa-disable-code">Authenticator code</label>
            <input
              id="mfa-disable-code"
              name="code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="mfa-disable-password">Your password</label>
            <input
              id="mfa-disable-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={inputClass}
            />
          </div>
          <Button type="submit" tone="bubblegum" disabled={pending}>Turn off MFA</Button>
        </form>
      ) : setup ? (
        <form onSubmit={confirm} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2 space-y-2">
            <p className="text-sm font-extrabold text-ink">Authenticator secret</p>
            <code className="block break-all rounded-2xl border-[3px] border-ink/10 bg-sunshine/20 px-4 py-3 text-sm font-black tracking-wider text-ink">
              {setup.secret}
            </code>
            <a href={setup.uri} className="text-xs font-extrabold text-grape underline">
              Open in an authenticator app
            </a>
          </div>
          <div>
            <label className={labelClass} htmlFor="mfa-confirm-code">6-digit code</label>
            <input
              id="mfa-confirm-code"
              name="code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              className={inputClass}
            />
          </div>
          <Button type="submit" disabled={pending}>Confirm and turn on MFA</Button>
        </form>
      ) : (
        <Button onClick={begin} disabled={pending}>Set up authenticator app</Button>
      )}

      {enrolledAt && (
        <p className="text-xs font-bold text-ink/50">Enrolled: {new Date(enrolledAt).toLocaleDateString()}</p>
      )}
    </div>
  );
}
