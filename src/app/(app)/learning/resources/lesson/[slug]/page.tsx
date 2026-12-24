import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { AreaBadge } from "@/components/AreaBadge";
import { QuizPlayer } from "@/components/QuizPlayer";
import { LessonLevelPicker } from "@/components/resources/LessonLevelPicker";
import { ReadAloudButton } from "@/components/resources/ReadAloudButton";
import { Card, PageHeader } from "@/components/ui";
import {
  resourcesForLevel, resourcesForLevelAndSubject,
} from "@/lib/curriculum-resource-data";
import {
  BASIC_BAND_META, BASIC_LEVEL_BAND, RESOURCE_SUBJECT_META,
  curriculumHref, curriculumLevelForClassLevel, handoutHref, isBasicLevel,
  type BasicLevel,
} from "@/lib/curriculum-resources";
import { prisma } from "@/lib/prisma";
import { requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function CurriculumLessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ level?: string | string[] }>;
}) {
  const scope = await requireScope();
  const { slug } = await params;
  const query = await searchParams;
  const requested = (Array.isArray(query.level) ? query.level[0] : query.level) ?? "";

  const cleanRequest = requested.trim();
  let level: BasicLevel = isBasicLevel(cleanRequest) ? cleanRequest : "Basic 1";
  if (!isBasicLevel(cleanRequest)) {
    let classLevel: string | null = null;
    if (scope.classId) {
      const own = await prisma.schoolClass.findUnique({
        where: { id: scope.classId },
        select: { level: true },
      });
      classLevel = own?.level ?? null;
    } else if (scope.role === Role.PARENT && scope.childIds.length > 0) {
      const child = await prisma.user.findFirst({
        where: { id: { in: scope.childIds }, classId: { not: null } },
        select: { class: { select: { level: true } } },
      });
      classLevel = child?.class?.level ?? null;
    }
    if (classLevel) level = curriculumLevelForClassLevel(classLevel);
  }

  const resource = resourcesForLevel(level).find((item) => item.slug === slug);
  if (!resource) notFound();

  const subject = RESOURCE_SUBJECT_META[resource.subject];
  const bandMeta = BASIC_BAND_META[BASIC_LEVEL_BAND[level]];
  const backHref = `/learning/resources?level=${encodeURIComponent(level)}`;
  const siblings = resourcesForLevelAndSubject(level, resource.subject);
  const currentIndex = siblings.findIndex((item) => item.slug === resource.slug);
  const nextLesson = siblings.length > 1 ? siblings[(currentIndex + 1) % siblings.length] : null;
  const readText = [
    ...resource.notes.map((note) => `${note.heading}. ${note.body}`),
    ...resource.keyTerms.map(([term, meaning]) => `${term} means ${meaning}.`),
  ].join(" ");

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="text-sm font-black text-grape underline decoration-2 underline-offset-4 hover:text-ink"
        >
          ← Back to {level} GES resources
        </Link>
        <AreaBadge compact />
      </div>

      <PageHeader
        emoji={resource.emoji}
        title={resource.title}
        subtitle={`${subject.emoji} ${subject.label} · ${resource.strand} · ${level}`}
      />

      <Card tint={subject.tint as "mint" | "sky" | "grape" | "sunshine" | "bubblegum" | "white"}>
        <div className="flex flex-wrap gap-2 text-xs font-black">
          <span className="rounded-full bg-white px-3 py-1.5 text-ink">
            🇬🇭 GES Standard-Based Curriculum
          </span>
          <span className="rounded-full bg-white px-3 py-1.5 text-ink">
            {bandMeta.emoji} {bandMeta.label} · {level}
          </span>
          <span className={`rounded-full px-3 py-1.5 ${subject.badgeClass}`}>
            {subject.emoji} {subject.label}
          </span>
          <span className="rounded-full bg-white px-3 py-1.5 text-ink">
            🧠 {resource.questions.length} practice questions
          </span>
        </div>
        <p className="mt-4 text-base font-bold text-ink/80">{resource.summary}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <ReadAloudButton text={readText} label={resource.title} />
          <a
            href={handoutHref(resource.slug, level)}
            download
            className="inline-flex min-h-11 items-center justify-center rounded-2xl border-[3px] border-ink/10 bg-sunshine px-4 py-2 text-sm font-black text-ink shadow-pop transition hover:-translate-y-0.5"
          >
            ⬇️ Download offline handout
          </a>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="space-y-6">
          <Card tint="white">
            <h2 className="text-xl font-black text-ink">🎯 What you will learn</h2>
            <ul className="mt-3 space-y-2 text-sm font-bold text-ink/75">
              {resource.objectives.map((objective) => (
                <li key={objective} className="flex gap-2">
                  <span aria-hidden>✅</span>
                  <span>{objective}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card tint="white">
            <h2 className="text-xl font-black text-ink">📖 Lesson notes</h2>
            <div className="mt-4 space-y-6">
              {resource.notes.map((note) => (
                <div key={note.heading}>
                  <h3 className="text-base font-black text-grape">{note.heading}</h3>
                  <p className="mt-1.5 text-sm font-semibold leading-relaxed text-ink/80">
                    {note.body}
                  </p>
                  {note.points?.length ? (
                    <ul className="mt-2 space-y-1 text-sm font-semibold text-ink/70">
                      {note.points.map((point) => (
                        <li key={point} className="flex gap-2">
                          <span aria-hidden>•</span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
          </Card>

          <Card tint="mint">
            <h2 className="text-xl font-black text-ink">🧪 Try it yourself</h2>
            <p className="mt-1 text-base font-black text-ink">{resource.activity.title}</p>
            <p className="mt-1 text-xs font-bold text-ink/60">
              Materials: {resource.activity.materials}
            </p>
            <ol className="mt-3 space-y-2 text-sm font-semibold text-ink/80">
              {resource.activity.steps.map((step, index) => (
                <li key={step} className="flex gap-2">
                  <span className="font-black text-grape">{index + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </Card>

          <Card tint="sunshine">
            <h2 className="text-xl font-black text-ink">🧠 Practice quiz</h2>
            <p className="mt-1 text-sm font-bold text-ink/60">
              Check what you remember. No Student Pass needed — core learning is free.
            </p>
            <QuizPlayer
              questions={resource.questions.map((question) => ({
                id: question.id,
                prompt: question.prompt,
                options: [...question.options],
                answerIndex: question.answerIndex,
                explanation: question.explanation,
              }))}
            />
          </Card>
        </div>

        <div className="space-y-6">
          <Card tint="sky">
            <h2 className="text-lg font-black text-ink">📝 Key terms</h2>
            <dl className="mt-3 space-y-3">
              {resource.keyTerms.map(([term, meaning]) => (
                <div key={term} className="rounded-2xl border-2 border-ink/10 bg-white p-3">
                  <dt className="text-sm font-black text-grape">{term}</dt>
                  <dd className="mt-0.5 text-xs font-semibold text-ink/70">{meaning}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card tint="white">
            <h2 className="text-lg font-black text-ink">🧭 More {level} lessons</h2>
            <p className="mt-1 text-xs font-bold text-ink/55">
              {resource.subject === "MATHS"
                ? "Mathematics questions are refreshed for your exact class level."
                : "Tap another lesson to keep learning at your own pace."}
            </p>
            <ul className="mt-3 space-y-2">
              {siblings.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={curriculumHref(item.slug, level)}
                    className={`block rounded-2xl border-2 px-3 py-2 text-sm font-bold transition ${
                      item.slug === resource.slug
                        ? "border-grape bg-grape/10 text-ink"
                        : "border-ink/10 bg-white text-ink/75 hover:bg-cream"
                    }`}
                  >
                    {item.emoji} {item.title}
                    {item.slug === resource.slug && <span className="ml-1 text-xs text-grape">(this lesson)</span>}
                  </Link>
                </li>
              ))}
            </ul>
            {nextLesson && nextLesson.slug !== resource.slug && (
              <div className="mt-4">
                <Link
                  href={curriculumHref(nextLesson.slug, level)}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-2xl border-[3px] border-ink/10 bg-grape px-4 py-2 text-sm font-black text-white shadow-pop transition hover:bg-grape/90"
                >
                  Next: {nextLesson.emoji} {nextLesson.title} →
                </Link>
              </div>
            )}
          </Card>

          <Card tint="grape">
            <h2 className="text-lg font-black text-ink">🎮 Want to play?</h2>
            <p className="mt-1 text-xs font-semibold text-ink/65">
              Practise these topics as games in The Jokpe Arcade with a Student Pass.
            </p>
            <Link
              href="/learning/games"
              className="mt-3 inline-flex min-h-10 w-full items-center justify-center rounded-2xl border-2 border-ink/10 bg-white px-4 py-2 text-sm font-black text-grape transition hover:bg-cream"
            >
              🎮 Open The Arcade
            </Link>
          </Card>

          <LessonLevelPicker slug={resource.slug} level={level} />
        </div>
      </div>

      <p className="mt-8 text-center text-sm font-bold text-ink/50">
        🇬🇭 Built on the GES Standard-Based Curriculum for basic schools · Jokpe EduTrk
      </p>
    </>
  );
}
