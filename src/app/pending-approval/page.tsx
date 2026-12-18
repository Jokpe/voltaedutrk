import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";
import { SignOutButton } from "@/components/SignOutButton";
import { getSessionState } from "@/lib/session-state";

export const dynamic = "force-dynamic";

export default async function PendingApprovalPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const state = await getSessionState(session.user.id);
  if (!state) redirect("/login");
  if (state.registrationSource !== "SELF") redirect("/dashboard");
  if (state.approvalStatus === "APPROVED" && state.active) redirect("/dashboard");

  const rejected = state.approvalStatus === "REJECTED";

  return (
    <main className="grid min-h-screen place-items-center bg-[#101a2b] px-4 py-12">
      <section className="w-full max-w-xl rounded-blob border-4 border-sunshine/40 bg-[#182338] p-7 text-center shadow-soft sm:p-10">
        <div className="mx-auto mb-4 w-fit rounded-2xl bg-white p-2.5 shadow-pop">
          <BrandLogo variant="print" className="h-14 w-auto" />
        </div>
        <div className="text-7xl" aria-hidden>{rejected ? "?" : "?"}</div>
        <p className="mt-4 text-xs font-black uppercase tracking-[0.22em] text-sunshine">
          {rejected ? "Registration not approved" : "Waiting for approval"}
        </p>
        <h1 className="mt-2 text-3xl font-black text-white sm:text-4xl">
          {rejected ? "Your registration was not approved" : "Your account is pending approval"}
        </h1>
        <p className="mt-4 text-base font-semibold leading-relaxed text-white/70">
          {rejected
            ? "A school or area administrator reviewed your self-registration and did not approve it. Contact your school for help."
            : "Your student account was created. A school, circuit, district, or region administrator must approve it before you can use Jokpe EduTrk."}
        </p>
        <div className="mt-6 rounded-2xl bg-white/5 p-4 text-left text-sm font-semibold text-white/60">
          <p className="font-black text-white/80">What happens next</p>
          <ul className="mt-2 space-y-1.5">
            <li>? Your selected region, district, circuit, school and class were recorded.</li>
            <li>? An administrator in your chain can approve or reject the request.</li>
            <li>? After approval, log in with the same email and password.</li>
          </ul>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <a href="mailto:support@jokpe-edu.gov.gh" className="inline-flex min-h-12 items-center justify-center rounded-2xl border-2 border-white/15 bg-white/10 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-white/20">Contact support</a>
          <SignOutButton label="Log out" />
        </div>
      </section>
    </main>
  );
}
