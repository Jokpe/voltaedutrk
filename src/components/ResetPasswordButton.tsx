"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  createResetLink,
  type AdminResetResult,
} from "@/app/password-actions";
import { Alert, Button } from "@/components/ui";

/** The People-page action that creates a one-time link for somebody below you. */
export function ResetPasswordButton({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<AdminResetResult | null>(null);
  const [copied, setCopied] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pendingRef = useRef(pending);
  pendingRef.current = pending;

  function close() {
    if (pendingRef.current) return;
    setOpen(false);
    setResult(null);
    setCopied(false);
  }

  // Move focus into the dialog, keep Tab inside it, and return focus to the
  // trigger afterwards. Escape closes unless a reset link is being created.
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const trigger = triggerRef.current;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      (trigger ?? previouslyFocused)?.focus();
    };
  }, [open]);

  function generate() {
    const formData = new FormData();
    formData.set("userId", userId);
    setResult(null);
    setCopied(false);

    startTransition(async () => {
      try {
        setResult(await createResetLink(formData));
      } catch {
        setResult({ ok: false, error: "The link could not be created. Please try again." });
      }
    });
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        title={`Create a reset link for ${name}`}
        aria-label={`Create a reset link for ${name}`}
        onClick={() => setOpen(true)}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-[3px] border-ink/10 bg-white px-5 py-3 text-base font-extrabold text-ink shadow-pop transition hover:-translate-y-0.5 hover:bg-cream"
      >
        🔑
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`reset-dialog-title-${userId}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <section
            ref={dialogRef}
            className="w-full max-w-lg rounded-blob border-4 border-ink/10 bg-cream p-5 shadow-soft sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-wide text-ink/45">One-time reset</p>
                <h2 id={`reset-dialog-title-${userId}`} className="mt-1 text-2xl font-black text-ink">🔑 Reset {name}&apos;s password</h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={close}
                aria-label="Close"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border-2 border-ink/10 bg-white text-lg font-black text-ink/60 hover:bg-ink/5"
              >
                ✕
              </button>
            </div>

            <p className="mt-3 text-sm font-semibold leading-relaxed text-ink/65">
              This creates a private link that lets <strong>{name}</strong> choose their own password.
              You will never see or set the password. The link works once and expires after 45 minutes.
            </p>

            {!result && (
              <div className="mt-5">
                <Button type="button" tone="grape" className="w-full" onClick={generate} disabled={pending}>
                  {pending ? "Creating the link..." : "🔗 Create one-time link"}
                </Button>
                <p className="mt-2 text-center text-xs font-bold text-ink/45">
                  Only share the link privately with this person.
                </p>
              </div>
            )}

            {result && !result.ok && (
              <div className="mt-5 space-y-3">
                <Alert kind="error">🚫 {result.error}</Alert>
                <Button type="button" tone="grape" className="w-full" onClick={generate} disabled={pending}>
                  Try again
                </Button>
              </div>
            )}

            {result && result.ok && (
              <div className="mt-5 space-y-3">
                <Alert kind="success">
                  ✅ Link ready for <strong>{result.email}</strong>. It expires at{" "}
                  {new Date(result.expiresAt).toLocaleTimeString("en-GB", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                  and works once.
                </Alert>

                <label className="block text-sm font-extrabold text-ink/80" htmlFor={`reset-link-${userId}`}>
                  Reset link
                </label>
                <input
                  id={`reset-link-${userId}`}
                  readOnly
                  value={result.url}
                  onFocus={(event) => event.currentTarget.select()}
                  className="w-full rounded-2xl border-[3px] border-ink/15 bg-white px-4 py-3 text-sm font-semibold text-ink"
                />

                <div className="grid gap-2 sm:grid-cols-2">
                  <Button type="button" tone="mint" onClick={() => copyLink(result.url)}>
                    {copied ? "✅ Copied!" : "📋 Copy link"}
                  </Button>
                  <a
                    href={`mailto:${encodeURIComponent(result.email)}?subject=${encodeURIComponent(
                      "Reset your Jokpe EduTrk password"
                    )}&body=${encodeURIComponent(
                      `Hello ${result.name},\n\nUse this private link to choose a new Jokpe EduTrk password. It works once and expires after 45 minutes:\n\n${result.url}\n\nIf you did not ask for this, you can ignore this message.\n\nJokpe EduTrk`
                    )}`}
                    className="inline-flex min-h-12 items-center justify-center rounded-2xl border-[3px] border-ink/10 bg-white px-5 py-3 text-base font-extrabold text-ink shadow-pop transition hover:-translate-y-0.5"
                  >
                    ✉️ Open email app
                  </a>
                </div>

                <p className="text-xs font-bold text-ink/50">
                  If this link is lost, create a new one. Old unused links for this person are cancelled automatically.
                </p>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
