"use client";

import { useEffect } from "react";
import { logError } from "@/lib/logger";

/** Last-resort boundary when the app shell itself fails to load (e.g. offline). */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logError("global_error", { digest: error.digest ?? null, message: error.message.slice(0, 200) });
  }, [error]);

  return (
    <html lang="en">
      <body className="font-playful antialiased">
        <main className="grid min-h-screen place-items-center bg-[#fffaf2] px-4 py-10 text-[#20244a]">
          <div className="w-full max-w-lg rounded-3xl border-4 border-[#20244a] bg-white p-8 text-center shadow-[8px_8px_0_#20244a]">
            <div className="text-6xl" aria-hidden="true">📶</div>
            <h1 className="mt-4 text-3xl font-black">Connection interrupted</h1>
            <p className="mt-3 text-sm font-bold leading-relaxed text-[#20244a]/65">
              We could not reach Jokpe EduTrk. Check your internet connection, then try again. Nothing was lost.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={reset}
                className="rounded-2xl border-[3px] border-[#20244a]/10 bg-[#7c5cff] px-5 py-3 font-extrabold text-white shadow-[4px_4px_0_#20244a]"
              >
                - Try again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-2xl border-[3px] border-[#20244a]/10 bg-white px-5 py-3 font-extrabold text-[#20244a] shadow-[4px_4px_0_#20244a]"
              >
                Reload page
              </button>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
