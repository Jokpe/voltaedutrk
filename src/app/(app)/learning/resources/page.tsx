import Link from "next/link";
import { ClassBand, Prisma, ResourceKind, Role } from "@prisma/client";
import { createResource } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { ResourceCard } from "@/components/ResourceCard";
import { CurriculumLevelPicker } from "@/components/resources/CurriculumLevelPicker";
import { CurriculumResourceCard } from "@/components/resources/CurriculumResourceCard";
import {
  Alert, Button, Card, EmptyState, Field, LinkButton, PageHeader, inputClass,
} from "@/components/ui";
import {
  CURRICULUM_RESOURCE_COUNT, isResourceSubject, resourcesForLevel,
} from "@/lib/curriculum-resource-data";
import {
  BASIC_BAND_META, BASIC_LEVEL_BAND, RESOURCE_SUBJECTS, RESOURCE_SUBJECT_META,
  RESOURCES_PER_LEVEL, curriculumLevelForClassLevel, isBasicLevel,
  type BasicLevel, type ResourceSubject,
} from "@/lib/curriculum-resources";
import { prisma } from "@/lib/prisma";
import {
  CLASS_BANDS, CLASS_BAND_META, RESOURCE_KINDS, RESOURCE_KIND_META,
  bandFromClassLevel, isClassBand, isResourceKind,
} from "@/lib/resources";
import { TEACHING_ROLES } from "@/lib/roles";
import { classWhere, requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

type SearchParams = {
  q?: string | string[];
  kind?: string | string[];
  band?: string | string[];
  subject?: string | string[];
  level?: string | string[];
  gesSubject?: string | string[];
};

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default async function ResourcesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const scope = await requireScope();
  const params = await searchParams;

  const staffView = TEACHING_ROLES.includes(scope.role);
  const learnerView = scope.role === Role.STUDENT || scope.role === Role.PARENT;

  let childClassIds: string[] = [];
  let childSchoolIds: string[] = [];
  if (scope.role === Role.PARENT) {
    const children = await prisma.user.findMany({
      where: { id: { in: scope.childIds.length ? scope.childIds : ["__none__"] } },
      select: { classId: true, schoolId: true },
    });
    childClassIds = children.map((child) => child.classId).filter((id): id is string => Boolean(id));
    childSchoolIds = children.map((child) => child.schoolId).filter((id): id is string => Boolean(id));
  }

  const classes = staffView
    ? await prisma.schoolClass.findMany({ where: classWhere(scope), orderBy: { name: "asc" } })
    : [];

  // The learner's own class band is the default "For You" filter.
  const ownClassIds = new Set<string>();
  if (scope.classId) ownClassIds.add(scope.classId);
  scope.classIds.forEach((id) => ownClassIds.add(id));
  childClassIds.forEach((id) => ownClassIds.add(id));

  const ownClasses = ownClassIds.size
    ? await prisma.schoolClass.findMany({
        where: { id: { in: [...ownClassIds] } },
        select: { level: true },
      })
    : [];

  const ownBands = [
    ...new Set(
      ownClasses
        .map((schoolClass) => bandFromClassLevel(schoolClass.level))
        .filter((band): band is ClassBand => Boolean(band))
    ),
  ];

  const rawBand = one(params.band);
  const hasBandParam = params.band !== undefined;
  const requestedBand = isClassBand(rawBand) ? (rawBand as ClassBand) : null;
  const defaultBand = learnerView && ownBands.length === 1 ? ownBands[0] : null;
  const activeBand = hasBandParam ? requestedBand : defaultBand;
  const activeKind = isResourceKind(one(params.kind)) ? (one(params.kind) as ResourceKind) : null;
  const subjectId = one(params.subject).trim();
  const query = one(params.q).trim();

  // GES curriculum library: matched to the learner's own class by default.
  const requestedLevel = one(params.level).trim();
  const gesLevel: BasicLevel = isBasicLevel(requestedLevel)
    ? requestedLevel
    : ownClasses.length > 0
      ? curriculumLevelForClassLevel(ownClasses[0].level)
      : "Basic 1";
  const gesSubjectParam = one(params.gesSubject).trim().toUpperCase();
  const activeGesSubject: ResourceSubject | null = isResourceSubject(gesSubjectParam)
    ? gesSubjectParam
    : null;
  const gesResources = resourcesForLevel(gesLevel).filter(
    (resource) => !activeGesSubject || resource.subject === activeGesSubject,
  );
  const gesBandMeta = BASIC_BAND_META[BASIC_LEVEL_BAND[gesLevel]];
  const gesBaseHref = `/learning/resources?level=${encodeURIComponent(gesLevel)}`;

  const visibility: Prisma.ResourceWhereInput = {
    OR: [
      { classId: null, schoolId: null },
      // School-wide resources only; class resources below are matched by class id.
      ...(scope.schoolId ? [{ schoolId: scope.schoolId, classId: null }] : []),
      ...(scope.classId ? [{ classId: scope.classId }] : []),
      ...scope.classIds.map((classId) => ({ classId })),
      ...childClassIds.map((classId) => ({ classId })),
      ...childSchoolIds.map((schoolId) => ({ schoolId, classId: null })),
    ],
  };

  const filters: Prisma.ResourceWhereInput[] = [visibility];
  if (activeBand) filters.push({ OR: [{ band: activeBand }, { band: null }] });
  if (activeKind) filters.push({ kind: activeKind });
  if (subjectId) filters.push({ subjectId });
  if (query) {
    filters.push({
      OR: [
        { title: { contains: query, mode: "insensitive" } },
        { description: { contains: query, mode: "insensitive" } },
      ],
    });
  }

  const [resources, subjects] = await Promise.all([
    prisma.resource.findMany({
      where: { published: true, AND: filters },
      include: {
        class: { select: { name: true } },
        school: { select: { name: true } },
        subject: { select: { name: true, emoji: true } },
        uploadedBy: { select: { name: true, emoji: true } },
        likes: { select: { userId: true } },
        comments: {
          orderBy: { createdAt: "desc" },
          take: 3,
          include: { user: { select: { name: true, emoji: true } } },
        },
        quizQuestions: {
          orderBy: { position: "asc" },
          select: { id: true, prompt: true, options: true, answerIndex: true },
        },
        _count: { select: { likes: true, comments: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    prisma.subject.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, emoji: true } }),
  ]);

  const heading = learnerView ? "New Resources For You" : "Resource library";

  return (
    <>
      <PageHeader
        emoji="📚"
        title={heading}
        subtitle={
          activeBand
            ? `Showing ${CLASS_BAND_META[activeBand].label} resources first - search and explore below.`
            : "Audio, video, PDFs, photos and quizzes for every learner."
        }
        action={<AreaBadge compact />}
      />

      <section id="ges-curriculum" className="mt-6">
        <Card tint="sky">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-wide text-ink/55">
                🇬🇭 GES Standard-Based Curriculum - Basic School
              </p>
              <h2 className="mt-1 text-xl font-black text-ink sm:text-2xl">
                {gesBandMeta.emoji} {gesLevel} - {gesBandMeta.label} learning resources
              </h2>
              <p className="mt-1 text-sm font-semibold text-ink/60">
                {gesBandMeta.description} {RESOURCES_PER_LEVEL} lessons with activities,
                5-question quizzes and printable offline handouts for {gesLevel}.
              </p>
            </div>
            <CurriculumLevelPicker level={gesLevel} />
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href={gesBaseHref}
              className={`rounded-full px-3 py-1.5 text-xs font-black transition ${
                activeGesSubject === null
                  ? "bg-grape text-white"
                  : "border-2 border-ink/10 bg-white text-ink/70 hover:bg-cream"
              }`}
            >
              🌍 All subjects ({RESOURCES_PER_LEVEL})
            </Link>
            {RESOURCE_SUBJECTS.map((subject) => {
              const meta = RESOURCE_SUBJECT_META[subject];
              const active = activeGesSubject === subject;
              return (
                <Link
                  key={subject}
                  href={`${gesBaseHref}&gesSubject=${subject}`}
                  className={`rounded-full px-3 py-1.5 text-xs font-black transition ${
                    active
                      ? meta.badgeClass
                      : "border-2 border-ink/10 bg-white text-ink/70 hover:bg-cream"
                  }`}
                >
                  {meta.emoji} {meta.label}
                </Link>
              );
            })}
          </div>
        </Card>

        <div className="mb-3 mt-7 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-black text-ink">
            {learnerView ? "📖 Your GES lessons" : "📖 GES curriculum lessons"} ({gesResources.length})
          </h2>
          <span className="rounded-full bg-mint/25 px-3 py-1 text-xs font-black text-ink">
            ✅ Free core learning - no Student Pass needed
          </span>
        </div>

        {gesResources.length === 0 ? (
          <EmptyState emoji="📖" message="Choose another subject or class level to see GES lessons." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gesResources.map((resource) => (
              <CurriculumResourceCard key={`${gesLevel}-${resource.slug}`} resource={resource} />
            ))}
          </div>
        )}

        <p className="mt-4">
          <Alert kind="info">
            🇬🇭 {CURRICULUM_RESOURCE_COUNT} GES-aligned resources cover KG 1 - JHS 3 across English,
            Mathematics, Science (including Agric and Technical Drawing), History, Social Studies and
            Computing. Every lesson works offline and includes a practice quiz and a downloadable handout.
            Religious studies is not offered.
          </Alert>
        </p>
      </section>

      <section className="mt-10">
        <div className="mb-4">
          <h2 className="text-xl font-black text-ink sm:text-2xl">
            {learnerView ? "📥 Shared resources from your school" : "📚 School & teacher resources"}
          </h2>
          <p className="text-sm font-bold text-ink/55">
            Audio, video, PDFs, photos, links and quizzes shared by your teachers and school.
          </p>
        </div>

      {staffView && (
        <Card tint="mint">
          <h2 className="text-xl font-black text-ink">➕ Share a resource with your class</h2>
          <form action={createResource} className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Title" htmlFor="resource-title">
              <input
                id="resource-title"
                name="title"
                required
                minLength={2}
                placeholder="e.g. Times Table Fun"
                className={inputClass}
              />
            </Field>
            <Field label="Link" htmlFor="resource-url">
              <input
                id="resource-url"
                name="url"
                type="url"
                required
                placeholder="https://..."
                className={inputClass}
              />
            </Field>
            <Field label="Emoji" htmlFor="resource-emoji">
              <input
                id="resource-emoji"
                name="emoji"
                defaultValue="📚"
                maxLength={8}
                className={inputClass}
              />
            </Field>
            <Field label="Class (optional)" htmlFor="resource-class">
              <select id="resource-class" name="classId" className={inputClass}>
                <option value="">- school / national -</option>
                {classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="sm:col-span-2">
              <label
                className="mb-1.5 block text-sm font-extrabold text-ink/80"
                htmlFor="resource-description"
              >
                Description
              </label>
              <textarea
                id="resource-description"
                name="description"
                rows={2}
                className={inputClass}
                placeholder="What will learners find here?"
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" tone="grape" className="w-full text-lg">
                📚 Share resource
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card tint="white">
        <h2 className="text-xl font-black text-ink">🔎 Search shared resources</h2>
        <form method="get" className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <input type="hidden" name="level" value={gesLevel} />
          <Field label="Search" htmlFor="resource-search">
            <input
              id="resource-search"
              name="q"
              defaultValue={query}
              placeholder="Title or words..."
              className={inputClass}
            />
          </Field>
          <Field label="Type" htmlFor="resource-kind">
            <select id="resource-kind" name="kind" defaultValue={activeKind ?? ""} className={inputClass}>
              <option value="">All types</option>
              {RESOURCE_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {RESOURCE_KIND_META[kind].emoji} {RESOURCE_KIND_META[kind].label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Class band" htmlFor="resource-band">
            <select
              id="resource-band"
              name="band"
              defaultValue={activeBand ?? (hasBandParam ? "ALL" : "")}
              className={inputClass}
            >
              <option value="ALL">🌍 All classes</option>
              {CLASS_BANDS.map((band) => (
                <option key={band} value={band}>
                  {CLASS_BAND_META[band].emoji} {CLASS_BAND_META[band].label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Subject" htmlFor="resource-subject">
            <select id="resource-subject" name="subject" defaultValue={subjectId} className={inputClass}>
              <option value="">All subjects</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.emoji} {subject.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex items-end gap-2">
            <Button type="submit" tone="grape" className="flex-1">
              🔎 Search
            </Button>
          </div>
        </form>
        {(query || activeKind || hasBandParam || subjectId) && (
          <div className="mt-3">
            <LinkButton href="/learning/resources" tone="white" className="min-h-10 px-4 py-2 text-sm">
              ✨ Clear filters
            </LinkButton>
          </div>
        )}
      </Card>

      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-black text-ink">
            {learnerView ? "📥 New Resources For You" : "📚 Resources for you"} ({resources.length})
          </h2>
          {activeBand && (
            <span className="rounded-full bg-sunshine/40 px-3 py-1 text-xs font-black text-ink">
              {CLASS_BAND_META[activeBand].emoji} {CLASS_BAND_META[activeBand].label} focus
            </span>
          )}
        </div>

        {resources.length === 0 ? (
          <EmptyState
            emoji="📚"
            message="No resources match this search yet. Try clearing the filters or checking another class band."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {resources.map((resource) => (
              <ResourceCard key={resource.id} resource={resource} currentUserId={scope.id} />
            ))}
          </div>
        )}

        <p className="mt-4">
          <Alert kind="info">
            🔒 Shared resources are filtered to your school, class (or your children&apos;s classes) and
            national developer resources. Tap ❤️ to like and 💬 to encourage the teacher.
          </Alert>
        </p>
      </section>
      </section>
    </>
  );
}
