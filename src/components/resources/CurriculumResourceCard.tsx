import Link from "next/link";
import { RESOURCE_SUBJECT_META, curriculumHref, type CurriculumResource } from "@/lib/curriculum-resources";

export function CurriculumResourceCard({ resource }: { resource: CurriculumResource }) {
  const subject = RESOURCE_SUBJECT_META[resource.subject];
  const href = curriculumHref(resource.slug, resource.level);

  return (
    <article className="flex flex-col rounded-blob border-[3px] border-ink/10 bg-white p-5 shadow-soft transition hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <span className="text-4xl" aria-hidden>{resource.emoji}</span>
        <span className={`rounded-full px-2.5 py-1 text-xs font-black ${subject.badgeClass}`}>
          {subject.emoji} {subject.label}
        </span>
      </div>

      <h3 className="mt-3 text-lg font-black text-ink">{resource.title}</h3>
      <p className="mt-0.5 text-xs font-extrabold uppercase tracking-wide text-ink/45">
        {resource.strand}
      </p>
      <p className="mt-2 text-sm font-semibold text-ink/65">{resource.summary}</p>

      <ul className="mt-3 space-y-1 text-xs font-bold text-ink/60">
        {resource.objectives.map((objective) => (
          <li key={objective}>• {objective}</li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap gap-2 text-xs font-black">
        <span className="rounded-full bg-sunshine/40 px-2.5 py-1 text-ink">
          🇬🇭 GES {resource.level}
        </span>
        <span className="rounded-full bg-mint/25 px-2.5 py-1 text-ink">
          🧠 {resource.questions.length} practice questions
        </span>
        <span className="rounded-full bg-cream px-2.5 py-1 text-ink/70">
          📄 Offline handout
        </span>
      </div>

      <Link
        href={href}
        className="mt-auto inline-flex min-h-11 items-center justify-center rounded-2xl border-[3px] border-ink/10 bg-grape px-4 py-2 pt-3 text-sm font-black text-white shadow-pop transition hover:bg-grape/90"
      >
        📖 Open lesson &amp; quiz
      </Link>
    </article>
  );
}
