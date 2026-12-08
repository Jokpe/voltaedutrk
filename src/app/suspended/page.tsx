import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";
import { SignOutButton } from "@/components/SignOutButton";
import { AREA_STATUS_LABEL } from "@/lib/control";
import {
  getAreaSuspension,
  suspensionHeading,
  suspensionMessage,
} from "@/lib/suspension";

export const dynamic = "force-dynamic";

/**
 * Deliberately outside the (app) layout: that layout calls requireScope(),
 * which would redirect back here and loop forever for a suspended area.
 */
export default async function SuspendedPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");

  const suspension = await getAreaSuspension(session.user.id);
  if (!suspension) redirect("/dashboard");

  return (
    <main className="grid min-h-screen place-items-center bg-[#101a2b] px-4 py-12">
      <section className="w-full max-w-xl rounded-blob border-4 border-bubblegum/40 bg-[#182338] p-7 text-center shadow-soft sm:p-10">
        <div className="mx-auto mb-4 w-fit rounded-2xl bg-white p-2.5 shadow-pop">
          <BrandLogo variant="print" className="h-14 w-auto" />
        </div>
        <div className="text-7xl" aria-hidden>
          ⛔
        </div>
        <p className="mt-4 text-xs font-black uppercase tracking-[0.22em] text-bubblegum">
          Access paused · {AREA_STATUS_LABEL[suspension.pending ? "PENDING" : "SUSPENDED"]}
        </p>
        <h1 className="mt-2 text-3xl font-black text-white sm:text-4xl">
          {suspensionHeading(suspension)}
        </h1>
        <p className="mt-4 text-base font-semibold leading-relaxed text-white/70">
          {suspensionMessage(suspension)}
        </p>

        {suspension.reason && !suspension.pending && (
          <p className="mt-5 rounded-2xl border-2 border-bubblegum/30 bg-bubblegum/15 px-4 py-3 text-sm font-bold text-bubblegum">
            Reason from the Super Admin: “{suspension.reason}”
          </p>
        )}

        <div className="mt-6 rounded-2xl bg-white/5 p-4 text-left text-sm font-semibold text-white/60">
          <p className="font-black text-white/80">What you can do</p>
          <ul className="mt-2 space-y-1.5">
            <li>• Wait for your Region / District / School admin to contact the Super Admin.</li>
            <li>• Try again after the area is restored — your work is still safe.</li>
            <li>• Your password and account have not been changed.</li>
          </ul>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <a
            href="mailto:support@jokpe-edu.gov.gh"
            className="inline-flex min-h-12 items-center justify-center rounded-2xl border-2 border-white/15 bg-white/10 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-white/20"
          >
            ✉️ Contact support
          </a>
          <SignOutButton label="Log out" />
        </div>

        <p className="mt-6 text-xs font-black uppercase tracking-widest text-white/30">
          JOKPE EDUTRK · Learn Together, Beyond Your School
        </p>
      </section>
    </main>
  );
}
