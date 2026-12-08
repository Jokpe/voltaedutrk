import type { CSSProperties } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import {
  SITE_EMOJI,
  SITE_LABEL,
  sitePath,
} from "@/lib/site";
import type { Leaderboard, PublicSiteRow } from "@/lib/site-data";

const DEFAULT_HERO = "/site/hero-jokpe.svg";
const DEFAULT_LOGO = "/brand/jokpe-logo.png";

function SectionTitle({ emoji, children }: { emoji: string; children: React.ReactNode }) {
  return (
    <h2 className="mb-5 flex items-center gap-3 text-2xl font-black text-ink sm:text-3xl">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--site-accent)] text-2xl text-white shadow-pop">
        {emoji}
      </span>
      {children}
    </h2>
  );
}

function Board({
  emoji,
  title,
  rows,
  empty,
  tone,
}: {
  emoji: string;
  title: string;
  rows: { name: string; value: number }[];
  empty: string;
  tone: "primary" | "accent";
}) {
  const badge = tone === "primary" ? "bg-[var(--site-primary)]" : "bg-[var(--site-accent)]";
  return (
    <div className="rounded-blob border-[3px] border-ink/10 bg-white p-5 shadow-soft">
      <h3 className="mb-4 text-lg font-black text-ink">
        {emoji} {title}
      </h3>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-cream px-4 py-6 text-center text-sm font-bold text-ink/60">{empty}</p>
      ) : (
        <ol className="space-y-3">
          {rows.map((row, index) => (
            <li key={`${row.name}-${index}`} className="flex items-center gap-3">
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-black text-white ${badge}`}
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-extrabold text-ink">{row.name}</span>
              <span className="shrink-0 rounded-full bg-ink/5 px-2.5 py-1 text-xs font-black text-ink">
                {Math.round(row.value)}%
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/**
 * The public, password-free website. Every section degrades gracefully so a
 * brand-new area still has a real page from the moment it is created.
 */
export function PublicSite({
  site,
  areaName,
  crumbs,
  leaderboard,
}: {
  site: PublicSiteRow;
  areaName: string;
  crumbs: string[];
  leaderboard: Leaderboard;
}) {
  const style = {
    "--site-primary": site.primaryColor,
    "--site-accent": site.accentColor,
  } as CSSProperties;
  const hero = site.heroPhoto || DEFAULT_HERO;
  const logo = site.logo || DEFAULT_LOGO;
  const showHeadteacher =
    site.level === "SCHOOL" || Boolean(site.headteacherName || site.headteacherMessage);
  const sections = [
    { label: "About", href: "#about" },
    ...(showHeadteacher ? [{ label: "Headteacher", href: "#headteacher" }] : []),
    { label: "News", href: "#news" },
    { label: "Gallery", href: "#gallery" },
    { label: "Leaderboard", href: "#leaderboard" },
    { label: "Contact", href: "#contact" },
  ];

  return (
    <div style={style} className="min-h-screen bg-cream font-playful">
      <header className="sticky top-0 z-20 border-b-4 border-ink/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href={sitePath(site.level, site.slug)} className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} alt={`${areaName} logo`} className="h-12 w-auto max-w-[180px] rounded-xl object-contain" />
            <span className="leading-tight">
              <span className="block text-base font-black text-ink sm:text-lg">{areaName}</span>
              <span className="block text-[10px] font-black uppercase tracking-widest text-grape">
                {SITE_EMOJI[site.level]} {SITE_LABEL[site.level]} · JOKPE EDUTRK
              </span>
            </span>
          </Link>
          <nav className="flex flex-wrap items-center gap-1 text-xs font-black sm:gap-2 sm:text-sm">
            {sections.map(({ label, href }) => (
              <a
                key={href}
                href={href}
                className="rounded-full px-3 py-2 text-ink/70 transition hover:bg-[var(--site-primary)] hover:text-white"
              >
                {label}
              </a>
            ))}
            <Link href="/login" className="ml-1 rounded-full bg-ink px-4 py-2 text-white">
              Staff login
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section
          className="relative flex min-h-[360px] items-end bg-cover bg-center px-4 py-14 sm:min-h-[440px] sm:px-6"
          style={{
            backgroundImage: `linear-gradient(180deg, rgba(32,36,74,0.25), rgba(32,36,74,0.82)), url('${encodeURI(hero)}')`,
          }}
        >
          <div className="mx-auto w-full max-w-6xl">
            <p className="mb-3 inline-flex rounded-full bg-white/90 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-ink">
              🌊 Ghana · Learn · Play · Grow
            </p>
            <h1 className="max-w-3xl text-4xl font-black leading-tight text-white drop-shadow sm:text-6xl">
              {site.tagline || `Welcome to ${areaName}`}
            </h1>
            <p className="mt-4 max-w-2xl text-base font-bold text-white/85 sm:text-lg">
              {crumbs.join("  ›  ")}
            </p>
            <a
              href="#about"
              className="mt-6 inline-flex min-h-12 items-center rounded-2xl border-[3px] border-white/80 bg-[var(--site-primary)] px-6 py-3 font-black text-white shadow-pop transition hover:-translate-y-0.5"
            >
              {site.level === "SCHOOL" ? "Explore our school" : "Explore our community"} ↓
            </a>
          </div>
        </section>

        <div className="mx-auto max-w-6xl space-y-16 px-4 py-14 sm:px-6 sm:py-20">
          <section id="about">
            <SectionTitle emoji="💫">About {areaName}</SectionTitle>
            <div className="rounded-blob border-[3px] border-ink/10 bg-white p-6 shadow-soft sm:p-8">
              <p className="whitespace-pre-wrap text-base font-semibold leading-relaxed text-ink/80 sm:text-lg">
                {site.about || `Welcome to the official page for ${areaName}.`}
              </p>
            </div>
          </section>

          {showHeadteacher && (
            <section id="headteacher">
              <SectionTitle emoji="👩‍🏫">Headteacher&apos;s message</SectionTitle>
              <div className="flex flex-col gap-6 rounded-blob border-[3px] border-ink/10 bg-[var(--site-primary)]/10 p-6 shadow-soft sm:flex-row sm:items-center sm:p-8">
                {site.headteacherPhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={site.headteacherPhoto}
                    alt={site.headteacherName ?? "Headteacher"}
                    className="h-28 w-28 shrink-0 rounded-3xl border-4 border-white object-cover shadow-pop"
                  />
                ) : (
                  <span className="grid h-28 w-28 shrink-0 place-items-center rounded-3xl border-4 border-white bg-white text-6xl shadow-pop">
                    👩‍🏫
                  </span>
                )}
                <div>
                  <p className="text-lg font-black text-ink">
                    {site.headteacherName || "Our Headteacher"}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap font-semibold leading-relaxed text-ink/75">
                    {site.headteacherMessage ||
                      "Our headteacher's welcome message will appear here soon. Please check back!"}
                  </p>
                </div>
              </div>
            </section>
          )}

          <section id="news">
            <SectionTitle emoji="📰">Latest news</SectionTitle>
            {site.news.length === 0 ? (
              <p className="rounded-blob border-4 border-dashed border-ink/15 bg-white/60 px-6 py-10 text-center font-bold text-ink/60">
                No news posts yet — check back soon! 🌱
              </p>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {site.news.map((item) => (
                  <article
                    key={item.id}
                    className="overflow-hidden rounded-blob border-[3px] border-ink/10 bg-white shadow-soft"
                  >
                    {item.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt="" className="h-36 w-full object-cover" />
                    )}
                    <div className="p-5">
                      <h3 className="text-lg font-black text-ink">
                        {item.emoji} {item.title}
                      </h3>
                      <p className="mt-2 whitespace-pre-wrap text-sm font-semibold leading-relaxed text-ink/70">
                        {item.body}
                      </p>
                      <p className="mt-4 text-[11px] font-bold uppercase tracking-wide text-ink/40">
                        {new Date(item.createdAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section id="gallery">
            <SectionTitle emoji="🖼️">Gallery</SectionTitle>
            {site.photos.length === 0 ? (
              <p className="rounded-blob border-4 border-dashed border-ink/15 bg-white/60 px-6 py-10 text-center font-bold text-ink/60">
                Photos from our school will appear here soon. 📸
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {site.photos.map((photo) => (
                  <figure
                    key={photo.id}
                    className="overflow-hidden rounded-3xl border-[3px] border-ink/10 bg-white shadow-pop"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.url} alt={photo.caption ?? "School gallery"} className="h-40 w-full object-cover" />
                    {photo.caption && (
                      <figcaption className="px-3 py-2 text-xs font-bold text-ink/60">{photo.caption}</figcaption>
                    )}
                  </figure>
                ))}
              </div>
            )}
          </section>

          <section id="leaderboard">
            <SectionTitle emoji="🏆">Leaderboard</SectionTitle>
            <p className="mb-5 text-sm font-bold text-ink/60">
              Based on this year&apos;s classwork + exam marks ({leaderboard.marksCounted} marks counted).
              Learner names show a first name and one initial only, to keep children safe. 🔒
            </p>
            <div className="grid gap-5 md:grid-cols-3">
              <Board
                emoji="⭐"
                title="Top 5 Best Students"
                rows={leaderboard.students}
                empty="No learner marks published yet."
                tone="primary"
              />
              <Board
                emoji="🏫"
                title="Best School Performance"
                rows={leaderboard.schools}
                empty="No school averages available yet."
                tone="accent"
              />
              <Board
                emoji="👩‍🏫"
                title="Best Teacher"
                rows={leaderboard.teachers}
                empty="No teacher marks recorded yet."
                tone="primary"
              />
            </div>
          </section>

          <section id="contact">
            <SectionTitle emoji="📞">Contact us</SectionTitle>
            <div className="grid gap-4 rounded-blob border-[3px] border-ink/10 bg-white p-6 shadow-soft sm:grid-cols-3 sm:p-8">
              <div>
                <p className="text-xs font-black uppercase tracking-wide text-ink/50">Email</p>
                <p className="mt-1 break-all font-extrabold text-ink">
                  {site.contactEmail || "info@jokpe-edu.gov.gh"}
                </p>
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-wide text-ink/50">Phone</p>
                <p className="mt-1 font-extrabold text-ink">{site.contactPhone || "—"}</p>
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-wide text-ink/50">Address</p>
                <p className="mt-1 font-extrabold text-ink">{site.address || areaName}</p>
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t-4 border-ink/10 bg-ink px-4 py-8 text-center text-white">
        <div className="mx-auto mb-4 w-fit rounded-2xl bg-white p-2.5 shadow-pop">
          <BrandLogo variant="print" className="h-14 w-auto" />
        </div>
        <p className="text-lg font-black">JOKPE EDUTRK · {areaName}</p>
        <p className="mt-1 text-sm font-bold text-white/70">Learn Together, Beyond Your School · Powered by GES Ghana 🇬🇭</p>
      </footer>
    </div>
  );
}
