"use client";

import { useState, useTransition } from "react";
import { createInvite } from "@/app/actions";
import { Alert, Button, Field, inputClass } from "@/components/ui";
import type { InviteResult } from "@/lib/invite";

type Option = { id: string; label: string };

/** Creates an invite and immediately reveals the shareable link. */
export function InviteGenerator({
  role,
  roleLabel,
  emoji,
  options,
  classes = [],
}: {
  role: string;
  roleLabel: string;
  emoji: string;
  options: Option[];
  classes?: Option[];
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<InviteResult | null>(null);
  const [copied, setCopied] = useState(false);

  const targetLabel =
    role === "REGION_ADMIN" ? "Region" :
    role === "DISTRICT_ADMIN" ? "District" :
    role === "CIRCUIT_ADMIN" ? "Circuit" :
    role === "SCHOOL_ADMIN" ? "School" : null;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setResult(null);
    setCopied(false);
    startTransition(async () => {
      setResult(await createInvite(formData));
    });
  }

  async function copy() {
    if (!result?.ok) return;
    try {
      await navigator.clipboard.writeText(result.url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const mailto = result?.ok && result.email
    ? `mailto:${result.email}?subject=${encodeURIComponent(`Your JOKPE EDUTRK ${roleLabel} invite`)}&body=${encodeURIComponent(
        `Hello!\n\nHere is your ${roleLabel} invite link. It expires in 7 days:\n${result.url}\n\nSee you soon! 🌊`
      )}`
    : null;

  return (
    <div>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {targetLabel && (
          <Field label={`${targetLabel} to hand over`} htmlFor="invite-target">
            <select id="invite-target" name={role === "REGION_ADMIN" ? "regionId" : role === "DISTRICT_ADMIN" ? "districtId" : role === "CIRCUIT_ADMIN" ? "circuitId" : "schoolId"} required className={inputClass}>
              <option value="">Choose {targetLabel.toLowerCase()}...</option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Email (optional - send it straight to them)" htmlFor="invite-email">
          <input id="invite-email" name="email" type="email" placeholder="name@jokpe-edu.gov.gh" className={inputClass} />
        </Field>
        <Field label="Short note (optional)" htmlFor="invite-message">
          <input id="invite-message" name="message" maxLength={160} placeholder="e.g. Welcome to the team! 🎉" className={inputClass} />
        </Field>

        {role === "TEACHER" && classes.length > 0 && (
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-sm font-extrabold text-ink/80">Classes this teacher will teach</p>
            <div className="flex flex-wrap gap-2">
              {classes.map((item) => (
                <label key={item.id} className="cursor-pointer rounded-2xl border-2 border-ink/10 bg-white px-3 py-2 text-sm font-bold text-ink">
                  <input type="checkbox" name="classIds" value={item.id} className="mr-1 accent-grape" />
                  {item.label}
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="sm:col-span-2">
          <Button type="submit" tone="grape" className="w-full text-lg" disabled={pending}>
            {pending ? "Creating your link..." : `🔗 Generate ${emoji} ${roleLabel} invite`}
          </Button>
        </div>
      </form>

      {result && !result.ok && (
        <div className="mt-4"><Alert kind="error">🚫 {result.error}</Alert></div>
      )}

      {result?.ok && (
        <div className="mt-5 rounded-blob border-[3px] border-mint bg-mint/15 p-5">
          <p className="text-sm font-black text-ink">✅ Invite ready - expires in 7 days!</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-2xl border-2 border-ink/10 bg-white px-4 py-3 text-sm font-black text-grape">
              {result.url}
            </code>
            <Button type="button" tone="mint" onClick={copy}>
              {copied ? "✅ Copied!" : "📋 Copy"}
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm font-bold text-ink/70">
            <span>🔑 Token: <strong className="text-ink">{result.token}</strong></span>
            {result.email && <span>📧 For: <strong className="text-ink">{result.email}</strong></span>}
            {mailto && (
              <a href={mailto} className="rounded-xl bg-white px-3 py-1.5 font-black text-grape underline decoration-2">
                ✉️ Open email
              </a>
            )}
          </div>
          {!result.email && (
            <p className="mt-3 text-xs font-bold text-ink/60">
              Tip: add an email next time to prefill a ready-to-send message.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
