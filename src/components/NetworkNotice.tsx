"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const NETWORK_ERROR = /Failed to fetch|NetworkError|Load failed|ECONNRESET|fetch failed|Server Action|ChunkLoadError/i;

/**
 * Server Actions fail silently when a mobile connection drops mid-POST.
 * Surface a clear, on-brand retry banner instead of leaving the user staring
 * at a button that looks like it did nothing.
 */
export function NetworkNotice() {
  const router = useRouter();
  const [visible, setVisible] = useState(false);

  const show = useCallback(() => setVisible(true), []);

  useEffect(() => {
    const onRejection = (event: PromiseRejectionEvent) => {
      const message = String(event.reason?.message ?? event.reason ?? "");
      if (NETWORK_ERROR.test(message)) show();
    };
    const onError = (event: ErrorEvent) => {
      if (NETWORK_ERROR.test(event.message ?? "")) show();
    };
    window.addEventListener("unhandledrejection", onRejection);
    window.addEventListener("error", onError, true);
    return () => {
      window.removeEventListener("unhandledrejection", onRejection);
      window.removeEventListener("error", onError, true);
    };
  }, [show]);

  if (!visible) return null;

  return (
    <div
      role="alert"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-2xl border-4 border-ink bg-bubblegum px-4 py-3 text-sm font-extrabold text-white shadow-pop"
    >
      <span>📶 Connection interrupted — your last click may not have saved. Check your network and retry.</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setVisible(false);
            router.refresh();
          }}
          className="rounded-xl border-2 border-white bg-white/20 px-3 py-1.5 text-xs font-black text-white hover:bg-white/30"
        >
          ↻ Retry
        </button>
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label="Dismiss network notice"
          className="rounded-xl border-2 border-white/50 px-2.5 py-1.5 text-xs font-black text-white"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
