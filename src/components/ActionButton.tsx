"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonTones, type ButtonTone } from "@/components/button-tones";

/**
 * Client button with live pending feedback. On slow mobile networks the
 * button disables and shows "Working..." while the server action is in flight,
 * so a click never looks like it did nothing.
 */
export function Button({
  children,
  tone = "grape",
  type = "button",
  className = "",
  name,
  value,
  disabled,
  title,
  ariaLabel,
  form,
  onClick,
}: {
  children: ReactNode;
  tone?: ButtonTone;
  type?: "button" | "submit";
  className?: string;
  name?: string;
  value?: string;
  disabled?: boolean;
  title?: string;
  ariaLabel?: string;
  form?: string;
  onClick?: () => void;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type={type}
      name={name}
      value={value}
      disabled={disabled || (type === "submit" && pending)}
      title={title}
      aria-label={ariaLabel}
      aria-busy={type === "submit" && pending ? true : undefined}
      form={form}
      onClick={onClick}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-[3px] border-ink/10 px-5 py-3 text-base font-extrabold shadow-pop transition hover:-translate-y-0.5 active:translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 ${buttonTones[tone]} ${className}`}
    >
      {type === "submit" && pending ? (
        <>
          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
          Working...
        </>
      ) : (
        children
      )}
    </button>
  );
}
