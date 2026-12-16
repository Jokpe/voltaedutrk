import Link from "next/link";
import type { ReactNode } from "react";
import { Role } from "@prisma/client";
import { ROLE_COLOR, ROLE_EMOJI, ROLE_LABEL } from "@/lib/roles";

export function Card({
  children,
  className = "",
  tint = "white",
}: {
  children: ReactNode;
  className?: string;
  tint?: "white" | "sunshine" | "mint" | "bubblegum" | "sky" | "grape";
}) {
  const tints = {
    white: "bg-white",
    sunshine: "bg-sunshine/25",
    mint: "bg-mint/15",
    bubblegum: "bg-bubblegum/15",
    sky: "bg-sky/20",
    grape: "bg-grape/10",
  };
  return (
    <section className={`rounded-blob border-[3px] border-ink/10 ${tints[tint]} p-5 shadow-soft sm:p-7 ${className}`}>
      {children}
    </section>
  );
}

type ButtonTone = "grape" | "sunshine" | "bubblegum" | "mint" | "sky" | "ink" | "white";

const buttonTones: Record<ButtonTone, string> = {
  grape: "bg-grape text-white hover:bg-grape/90",
  sunshine: "bg-sunshine text-ink hover:bg-sunshine/85",
  bubblegum: "bg-bubblegum text-white hover:bg-bubblegum/90",
  mint: "bg-mint text-white hover:bg-mint/90",
  sky: "bg-sky text-ink hover:bg-sky/85",
  ink: "bg-ink text-white hover:bg-ink/90",
  white: "bg-white text-ink hover:bg-cream",
};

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
  return (
    <button
      type={type}
      name={name}
      value={value}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel}
      form={form}
      onClick={onClick}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-[3px] border-ink/10 px-5 py-3 text-base font-extrabold shadow-pop transition hover:-translate-y-0.5 active:translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 ${buttonTones[tone]} ${className}`}
    >
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  children,
  tone = "grape",
  className = "",
}: {
  href: string;
  children: ReactNode;
  tone?: ButtonTone;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-[3px] border-ink/10 px-5 py-3 text-base font-extrabold shadow-pop transition hover:-translate-y-0.5 ${buttonTones[tone]} ${className}`}
    >
      {children}
    </Link>
  );
}

export function PageHeader({
  emoji,
  title,
  subtitle,
  action,
}: {
  emoji: string;
  title: string;
  subtitle?: string | ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-3xl bg-sunshine text-4xl shadow-pop animate-wiggle">
          {emoji}
        </span>
        <div className="min-w-0">
          <h1 className="text-3xl font-black tracking-tight text-ink sm:text-4xl">{title}</h1>
          {subtitle && <div className="mt-1 text-sm font-semibold text-ink/60 sm:text-base">{subtitle}</div>}
        </div>
      </div>
      {action}
    </header>
  );
}

const statTints = ["bg-sunshine", "bg-bubblegum", "bg-mint", "bg-sky", "bg-grape"];

export function StatCard({
  emoji,
  label,
  value,
  index = 0,
}: {
  emoji: string;
  label: string;
  value: string | number;
  index?: number;
}) {
  return (
    <Card className="flex items-center gap-4" tint="white">
      <span
        className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-3xl shadow-pop ${statTints[index % statTints.length]}`}
      >
        {emoji}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-ink/60">{label}</p>
        <p className="truncate text-2xl font-black text-ink">{value}</p>
      </div>
    </Card>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold ${ROLE_COLOR[role]}`}>
      <span aria-hidden>{ROLE_EMOJI[role]}</span>
      {ROLE_LABEL[role]}
    </span>
  );
}

export function EmptyState({ emoji = "🔎", message }: { emoji?: string; message: string }) {
  return (
    <div className="grid place-items-center gap-2 rounded-3xl border-4 border-dashed border-ink/15 bg-white/60 px-6 py-12 text-center">
      <span className="animate-float text-5xl">{emoji}</span>
      <p className="font-bold text-ink/70">{message}</p>
    </div>
  );
}

export function Alert({
  children,
  kind = "info",
}: {
  children: ReactNode;
  kind?: "info" | "error" | "success";
}) {
  const styles = {
    info: "bg-sky/20 text-ink border-sky",
    error: "bg-bubblegum/20 text-ink border-bubblegum",
    success: "bg-mint/20 text-ink border-mint",
  };
  return <div className={`rounded-2xl border-2 px-4 py-3 text-sm font-bold ${styles[kind]}`}>{children}</div>;
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-3xl border-[3px] border-ink/10 bg-white">
      <table className="w-full min-w-[640px] text-left text-sm">{children}</table>
    </div>
  );
}

export const thClass =
  "border-b-2 border-ink/10 bg-cream px-4 py-3 text-xs font-black uppercase tracking-wide text-ink/60";
export const tdClass = "border-b border-ink/5 px-4 py-3 font-semibold text-ink";

export const inputClass =
  "w-full rounded-2xl border-[3px] border-ink/15 bg-white px-4 py-3 text-base font-semibold text-ink outline-none transition placeholder:text-ink/35 focus:border-grape focus:ring-4 focus:ring-grape/15";
export const labelClass = "mb-1.5 block text-sm font-extrabold text-ink/80";

export function Field({
  label,
  htmlFor,
  children,
  className = "",
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className={labelClass} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
    </div>
  );
}
