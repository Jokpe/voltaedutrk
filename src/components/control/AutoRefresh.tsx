"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Refreshes the server-rendered Control Room on a short timer, so the charts
 * and totals feel live without a websocket or a heavyweight client bundle.
 */
export function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter();
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    if (left <= 0) {
      const active = document.activeElement;
      const typing =
        active instanceof HTMLElement &&
        ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName);
      const submitting = Boolean(document.querySelector('[aria-busy="true"]'));
      // Never replace the server tree while someone is typing a reason or a
      // Server Action is in flight: that drops typed input and makes buttons
      // look like their clicks did nothing.
      if (document.visibilityState !== "visible" || typing || submitting) {
        setLeft(15);
        return;
      }
      router.refresh();
      setLeft(seconds);
      return;
    }
    const timer = setTimeout(() => setLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [left, router, seconds]);

  return (
    <button
      type="button"
      onClick={() => {
        router.refresh();
        setLeft(seconds);
      }}
      className="inline-flex items-center gap-2 rounded-full border-2 border-emerald-300/40 bg-emerald-400/15 px-3 py-1.5 text-xs font-black text-emerald-100 transition hover:bg-emerald-400/25"
      title="Refresh now"
    >
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-300" />
      </span>
      Live · refresh in {left}s
    </button>
  );
}
