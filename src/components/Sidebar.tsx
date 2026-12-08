"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { NAV_GROUPS, type NavItem } from "@/lib/navigation";
import { BrandLogo } from "@/components/BrandLogo";

export function Sidebar({
  items,
  user,
  area,
}: {
  items: NavItem[];
  user: { name: string; emoji: string; roleLabel: string };
  area: string;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  const nav = (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
      {NAV_GROUPS.map((group) => {
        const groupItems = items.filter((item) => item.group === group);
        if (groupItems.length === 0) return null;
        return (
          <div key={group}>
            <p className="mb-2 px-3 text-[11px] font-black uppercase tracking-widest text-ink/40">{group}</p>
            <div className="space-y-1.5">
              {groupItems.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 font-extrabold transition ${
                      active ? "bg-grape text-white shadow-pop" : "text-ink/70 hover:bg-white hover:text-ink"
                    }`}
                  >
                    <span className="text-xl" aria-hidden>
                      {item.emoji}
                    </span>
                    <span className="text-sm">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="border-t-2 border-ink/10 bg-white/60 p-3">
      <div className="rounded-2xl bg-mint/20 px-3 py-2 text-center text-[11px] font-black text-ink/70">
        📍 {area}
      </div>
      <div className="mt-2 flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 shadow-pop">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-sunshine text-xl">{user.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-black text-ink">{user.name}</p>
          <p className="truncate text-[11px] font-bold text-ink/55">{user.roleLabel}</p>
        </div>
      </div>
      <button
        onClick={() => signOut({ callbackUrl: "/" })}
        className="mt-2 w-full rounded-xl border-2 border-ink/10 px-3 py-2 text-xs font-black text-ink/70 transition hover:border-bubblegum hover:bg-bubblegum/10 hover:text-ink"
      >
        🚪 Log out
      </button>
    </div>
  );

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-30 flex items-center justify-between border-b-[3px] border-ink/10 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2" aria-label="Jokpe EduTrk dashboard">
          <BrandLogo priority className="h-10 w-auto" />
        </Link>
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="grid h-11 w-11 place-items-center rounded-2xl bg-sunshine text-xl shadow-pop"
        >
          ☰
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button aria-label="Close menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-ink/50 backdrop-blur-sm" />
          <aside className="absolute inset-y-0 left-0 flex w-[82vw] max-w-xs flex-col rounded-r-blob bg-cream shadow-soft">
            <div className="flex items-center justify-between px-4 py-4">
              <BrandLogo className="h-9 w-auto" />
              <button
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="grid h-10 w-10 place-items-center rounded-xl bg-white text-lg shadow-pop"
              >
                ✕
              </button>
            </div>
            {nav}
            {footer}
          </aside>
        </div>
      )}

      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-r-[3px] border-ink/10 bg-cream/90 lg:flex">
        <Link href="/dashboard" className="flex items-center px-5 py-5" aria-label="Jokpe EduTrk dashboard">
          <BrandLogo priority className="h-12 w-auto max-w-[190px]" />
        </Link>
        {nav}
        {footer}
      </aside>
    </>
  );
}
