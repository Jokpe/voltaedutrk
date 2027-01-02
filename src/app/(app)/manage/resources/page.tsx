import { Prisma, Role } from "@prisma/client";
import { createDeveloperResource, deleteDeveloperResource } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Pagination, SearchForm } from "@/components/Pagination";
import {
  Alert, Button, Card, EmptyState, Field, LinkButton, PageHeader, inputClass,
} from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { pageNumber, pageRange, searchTerm, type PageParams } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import {
  CLASS_BANDS, CLASS_BAND_META, RESOURCE_KINDS, RESOURCE_KIND_META, classBandMeta,
  formatBytes,
} from "@/lib/resources";
import { requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

/**
 * Developer Resource Hub. Everything published here is global: no schoolId and
 * no classId, so every school in Ghana receives it immediately.
 */
export default async function DeveloperResourcesPage({ searchParams }: { searchParams: Promise<PageParams> }) {
  const scope = await requireScope();
  requireRoles(scope, [Role.SUPER_ADMIN]);
  const params = await searchParams;
  const q = searchTerm(params.q);
  const where: Prisma.ResourceWhereInput = {
    schoolId: null,
    classId: null,
    ...(q ? { OR: [
      { title: { contains: q, mode: "insensitive" as const } },
      { description: { contains: q, mode: "insensitive" as const } },
      { subject: { name: { contains: q, mode: "insensitive" as const } } },
    ] } : {}),
  };
  const page = pageRange(pageNumber(params.page), await prisma.resource.count({ where }));

  // National subject catalog (managed by Super Admin).
  const [subjects, resources] = await Promise.all([
    prisma.subject.findMany({ where: { schoolId: null }, orderBy: { name: "asc" } }),
    prisma.resource.findMany({
      where,
      include: {
        subject: { select: { name: true, emoji: true } },
        uploadedBy: { select: { name: true, emoji: true } },
        _count: { select: { likes: true, comments: true, quizQuestions: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: page.skip,
      take: page.take,
    }),
  ]);

  return (
    <>
      <PageHeader
        emoji="🚀"
        title="Developer Resource Hub"
        subtitle="Publish once. Every school, every phone, instantly."
        action={<AreaBadge compact />}
      />

      <Card tint="grape">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-black text-ink">🌍 Your power: publish to ALL schools</h2>
            <p className="mt-1 text-sm font-semibold text-ink/65">
              Upload audio, video, PDFs and photos, or build a quiz. Learners see it in
              &ldquo;New Resources For You&rdquo; filtered by their class band.
            </p>
          </div>
          <LinkButton href="/manage/resources/quiz" tone="sunshine" className="shrink-0">
            🧠 Build a quiz
          </LinkButton>
        </div>
      </Card>

      <Card className="mt-6" tint="white">
        <h2 className="text-xl font-black text-ink">⬆️ Publish a resource</h2>
        <p className="mt-1 text-sm font-semibold text-ink/60">
          Choose a class band so the right learners see it first. Leave the band empty to share
          with every class.
        </p>

        <form action={createDeveloperResource} className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field label="Title" htmlFor="dev-title" className="sm:col-span-2">
            <input
              id="dev-title"
              name="title"
              required
              minLength={3}
              maxLength={160}
              className={inputClass}
              placeholder="e.g. The Water Cycle - fun video lesson"
            />
          </Field>

          <Field label="Resource type" htmlFor="dev-kind">
            <select id="dev-kind" name="kind" required className={inputClass} defaultValue="PDF">
              {RESOURCE_KINDS.filter((kind) => kind !== "QUIZ").map((kind) => (
                <option key={kind} value={kind}>
                  {RESOURCE_KIND_META[kind].emoji} {RESOURCE_KIND_META[kind].label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Class band" htmlFor="dev-band">
            <select id="dev-band" name="band" className={inputClass} defaultValue="">
              <option value="">🌍 All classes</option>
              {CLASS_BANDS.map((band) => (
                <option key={band} value={band}>
                  {CLASS_BAND_META[band].emoji} {CLASS_BAND_META[band].label} -{" "}
                  {CLASS_BAND_META[band].description}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Subject" htmlFor="dev-subject">
            <select id="dev-subject" name="subjectId" className={inputClass} defaultValue="">
              <option value="">- no subject -</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.emoji} {subject.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Emoji" htmlFor="dev-emoji">
            <input
              id="dev-emoji"
              name="emoji"
              maxLength={8}
              className={inputClass}
              placeholder="📚"
            />
          </Field>

          <Field label="Upload a file" htmlFor="dev-file" className="sm:col-span-2">
            <input
              id="dev-file"
              name="file"
              type="file"
              accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,audio/aac,video/mp4,video/webm,video/quicktime,application/pdf,image/png,image/jpeg,image/webp,image/gif"
              className={inputClass}
            />
            <p className="mt-2 text-xs font-bold text-ink/50">
              MP3/WAV up to 25 MB - MP4/WEBM up to 120 MB - PDF up to 25 MB - photos up to 10 MB.
            </p>
          </Field>

          <Field label="Or paste a link (optional)" htmlFor="dev-url" className="sm:col-span-2">
            <input
              id="dev-url"
              name="url"
              type="url"
              className={inputClass}
              placeholder="https://..."
            />
          </Field>

          <Field label="Description (optional)" htmlFor="dev-description" className="sm:col-span-2">
            <textarea
              id="dev-description"
              name="description"
              rows={3}
              maxLength={4000}
              className={inputClass}
              placeholder="What will learners find in this resource?"
            />
          </Field>

          <div className="sm:col-span-2">
            <Button type="submit" tone="grape" className="w-full text-lg">
              🚀 Publish to every school
            </Button>
          </div>
        </form>
      </Card>

      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-black text-ink">📚 Published resources</h2>
          <span className="rounded-full bg-mint/20 px-3 py-1 text-xs font-black text-ink">
            Live for every school
          </span>
        </div>
        <SearchForm basePath="/manage/resources" placeholder="Search resources" />

        {resources.length === 0 ? (
          <EmptyState emoji="🚀" message="Nothing published yet. Upload your first resource above!" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {resources.map((resource) => {
              const kind = RESOURCE_KIND_META[resource.kind as keyof typeof RESOURCE_KIND_META];
              const band = classBandMeta(resource.band);
              return (
                <Card key={resource.id} tint="white" className="flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-4xl">{resource.emoji}</span>
                    <span className="rounded-full bg-grape/10 px-2.5 py-1 text-xs font-black text-grape">
                      {kind?.emoji ?? "📚"} {kind?.label ?? resource.kind}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-black text-ink">{resource.title}</h3>
                  <p className="mt-1 flex-1 text-sm font-semibold text-ink/60">
                    {resource.description || "No description yet."}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold text-ink/55">
                    {band ? (
                      <span className="rounded-full bg-sunshine/30 px-2.5 py-1">
                        {band.emoji} {band.label}
                      </span>
                    ) : (
                      <span className="rounded-full bg-mint/20 px-2.5 py-1">🌍 All classes</span>
                    )}
                    {resource.subject && (
                      <span className="rounded-full bg-sky/20 px-2.5 py-1">
                        {resource.subject.emoji} {resource.subject.name}
                      </span>
                    )}
                    {resource.sizeBytes ? (
                      <span className="rounded-full bg-cream px-2.5 py-1">
                        {formatBytes(resource.sizeBytes)}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-3 text-xs font-bold text-ink/45">
                    ❤️ {resource._count.likes} - 💬 {resource._count.comments}
                    {resource.kind === "QUIZ"
                      ? ` - 🧠 ${resource._count.quizQuestions} questions`
                      : ""}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {resource.url && (
                      <a
                        href={resource.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-2xl border-2 border-ink/10 bg-white px-3 py-2 text-sm font-black text-grape transition hover:bg-cream"
                      >
                        👀 Preview
                      </a>
                    )}
                    <form action={deleteDeveloperResource}>
                      <input type="hidden" name="id" value={resource.id} />
                      <Button type="submit" tone="white" ariaLabel={`Remove resource ${resource.title}`} className="min-h-10 px-3 py-2 text-sm">
                        🗑️ Remove
                      </Button>
                    </form>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
        <Pagination page={page.page} totalPages={page.totalPages} basePath="/manage/resources" query={q ? { q } : {}} />
      </section>

      <div className="mt-6">
        <Alert kind="info">
          🌍 Developer resources are national: they appear for every school. Likes, comments and
          quiz play are stored per learner, and learner names are only shown to signed-in users.
        </Alert>
      </div>
    </>
  );
}
