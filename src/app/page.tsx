import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";

const roles = [
  { emoji: "👑", label: "Developer", note: "The whole country" },
  { emoji: "🌍", label: "Region Admin", note: "Volta & every region" },
  { emoji: "🏙️", label: "District Admin", note: "Jokpe Municipal & more" },
  { emoji: "🧭", label: "Circuit Admin", note: "Jokpe Central & more" },
  { emoji: "🏫", label: "Headteacher", note: "One school" },
  { emoji: "👩‍🏫", label: "Teacher", note: "Their classes" },
  { emoji: "🧒", label: "Student", note: "Their own results" },
  { emoji: "👨‍👩‍👧", label: "Parent", note: "Their child" },
];

export default async function HomePage() {
  const session = await getServerSession(authOptions);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-7">
      <nav className="flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2" aria-label="Jokpe EduTrk home">
          <BrandLogo priority className="h-12 w-auto sm:h-14" />
        </Link>
        <Link
          href={session ? "/dashboard" : "/login"}
          className="rounded-2xl border-[3px] border-ink/10 bg-white px-5 py-3 text-sm font-black text-ink shadow-pop transition hover:-translate-y-0.5"
        >
          {session ? "Go to dashboard →" : "Log in →"}
        </Link>
      </nav>

      <section className="mt-12 grid items-center gap-10 lg:grid-cols-2">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-mint/20 px-4 py-2 text-sm font-black text-ink">
            🇬🇭 Built for the Ghana Education Service
          </span>
          <h1 className="mt-5 text-4xl font-black leading-tight tracking-tight text-ink sm:text-6xl">
            School life, <span className="text-grape">happy</span> and{" "}
            <span className="text-tangerine">organized</span>! 🎒
          </h1>
          <p className="mt-5 max-w-xl text-lg font-semibold leading-relaxed text-ink/70">
            One colourful home for every level of the GES chain — from the developer down to a learner in
            a classroom. Volta Region leads the way, and every admin sees <strong>their own</strong> region,
            district, circuit or school by name.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href={session ? "/dashboard" : "/login"}
              className="inline-flex min-h-14 items-center gap-2 rounded-2xl border-[3px] border-ink/10 bg-grape px-7 py-4 text-lg font-black text-white shadow-pop transition hover:-translate-y-0.5"
            >
              🚀 {session ? "Open my dashboard" : "Start learning"}
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex min-h-14 items-center gap-2 rounded-2xl border-[3px] border-ink/10 bg-white px-7 py-4 text-lg font-black text-ink shadow-pop transition hover:-translate-y-0.5"
            >
              👀 See how it works
            </a>
          </div>
          {(process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS === "true") && (
            <p className="mt-5 text-sm font-bold text-ink/50">
              Demo password: <code className="rounded-lg bg-sunshine/30 px-2 py-1">Volta123!</code> · Volta Region accounts are ready to explore.
            </p>
          )}
        </div>

        <div className="relative">
          <div className="absolute -inset-4 -z-10 rounded-blob bg-sunshine/25 blur-2xl" />
          <div className="mb-4 flex justify-center rounded-blob border-[3px] border-ink/10 bg-white p-3 shadow-soft">
            <BrandLogo variant="tagline" className="h-auto w-full max-w-[320px]" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              { emoji: "📝", label: "Scores", tint: "bg-sunshine/30" },
              { emoji: "✅", label: "Attendance", tint: "bg-mint/25" },
              { emoji: "🏆", label: "Report cards", tint: "bg-bubblegum/25" },
              { emoji: "🎮", label: "Fun games", tint: "bg-sky/30" },
            ].map((item) => (
              <div
                key={item.label}
                className={`flex min-h-36 flex-col items-center justify-center gap-2 rounded-blob border-[3px] border-ink/10 ${item.tint} p-5 text-center shadow-soft`}
              >
                <span className="animate-float text-5xl">{item.emoji}</span>
                <span className="text-lg font-black text-ink">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="mt-20">
        <h2 className="text-center text-3xl font-black text-ink sm:text-4xl">🌳 The chain of command</h2>
        <p className="mt-2 text-center font-semibold text-ink/60">
          You can only see and manage the branches <strong>below</strong> you.
        </p>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {roles.map((role) => (
            <div
              key={role.label}
              className="rounded-3xl border-[3px] border-ink/10 bg-white p-4 text-center shadow-pop transition hover:-translate-y-1"
            >
              <span className="text-4xl">{role.emoji}</span>
              <p className="mt-2 text-sm font-black text-ink">{role.label}</p>
              <p className="mt-1 text-[11px] font-bold text-ink/50">{role.note}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-20 rounded-blob border-[3px] border-ink/10 bg-white p-6 shadow-soft sm:p-10">
        <h2 className="text-2xl font-black text-ink sm:text-3xl">🔒 Safe by design</h2>
        <div className="mt-5 grid gap-5 text-sm font-semibold text-ink/70 sm:grid-cols-3">
          <p>🌍 A Region Admin never sees another region — even if they guess an id.</p>
          <p>🏫 A School Admin never sees another school or its learners.</p>
          <p>🛡️ Every change is written to an audit log with the actor&apos;s name.</p>
        </div>
      </section>

      <section className="mt-20 rounded-blob border-[3px] border-ink/10 bg-gradient-to-br from-grape/10 via-sky/10 to-mint/10 p-6 shadow-soft sm:p-10">
        <h2 className="text-2xl font-black text-ink sm:text-3xl">🌐 Explore a real public website</h2>
        <p className="mt-2 max-w-2xl font-semibold text-ink/65">
          Every region, district, circuit and school gets its own automatic website — with news,
          photos, a headteacher message and a child-safe leaderboard. Try the Jokpe demo:
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {[
            { href: "/r/volta", label: "🌍 Volta Region" },
            { href: "/d/jokpe-municipal", label: "🏙️ Jokpe Municipal" },
            { href: "/c/jokpe-central", label: "🧭 Jokpe Central Circuit" },
            { href: "/s/jokpe-model-school", label: "🏫 Jokpe Model School" },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-2xl border-[3px] border-ink/10 bg-white px-5 py-3 text-sm font-black text-ink shadow-pop transition hover:-translate-y-0.5 hover:bg-sunshine/30"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </section>

      <footer className="mt-14 text-center text-sm font-bold text-ink/45">
        Jokpe EduTrk · Learn Together, Beyond Your School 🇬🇭
      </footer>
    </main>
  );
}
