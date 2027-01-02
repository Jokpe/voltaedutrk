"use client";

import { useEffect, useState } from "react";

/** Offline-friendly read-aloud using the device's built-in speech synthesis. */
export function ReadAloudButton({ text, label }: { text: string; label: string }) {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!supported) return null;

  function toggle() {
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(`${label}. ${text}`);
    utterance.rate = 0.92;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(utterance);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="inline-flex min-h-11 items-center justify-center rounded-2xl border-[3px] border-ink/10 bg-sky px-4 py-2 text-sm font-black text-ink shadow-pop transition hover:-translate-y-0.5"
    >
      {speaking ? "⏹️ Stop reading" : "🔊 Listen to this lesson"}
    </button>
  );
}
