"use client";

import Link from "next/link";
import { useEffect } from "react";
import { logError } from "@/lib/logger";

/**
 * Friendly route-level boundary. It never renders the raw exception (which can
 * contain database details); operators get a structured console event instead.
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logError("page_error", { digest: error.digest ?? null, message: error.message.slice(0, 200) });
  }, [error]);

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-lg rounded-3xl border-4 border-ink bg-white p-8 text-center shadow-pop">
        <div className="text-6xl" aria-hidden="true">🧰</div>
        <h1 className="mt-4 text-3xl font-black text-ink">Something went wrong</h1>
        <p className="mt-3 text-sm font-bold leading-relaxed text-ink/65">
          Your work was not lost. Try again, or return to your dashboard and continue from there.
        </p>
        {error.digest && (
          <p className="mt-3 text-xs font-bold text-ink/45">Reference: {error.digest}</p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-2xl border-[3px] border-ink bg-grape px-5 py-3 font-black text-white shadow-pop"
          >
            Try again
          </button>
          <Link
            href="/dashboard"
            className="rounded-2xl border-[3px] border-ink bg-white px-5 py-3 font-black text-ink shadow-pop"
          >
            Back to dashboard
          </Link>
        </div>
        <p className="mt-6 text-xs font-black tracking-widest text-grape">JOKPE EDUTRK</p>
      </div>
    </main>
  );
}
