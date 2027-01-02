import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-lg rounded-3xl border-4 border-ink bg-white p-8 text-center shadow-pop">
        <BrandLogo priority className="mx-auto h-16 w-auto" />
        <div className="mt-4 text-6xl" aria-hidden="true">🧭</div>
        <h1 className="mt-3 text-3xl font-black text-ink">Page not found</h1>
        <p className="mt-3 text-sm font-bold leading-relaxed text-ink/65">
          That link does not lead anywhere in Jokpe EduTrk. Check the address or go back to a place you know.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-block rounded-2xl border-[3px] border-ink bg-grape px-5 py-3 font-black text-white shadow-pop"
        >
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}
