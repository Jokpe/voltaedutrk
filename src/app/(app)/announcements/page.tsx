import { Prisma, Role } from "@prisma/client";
import { createAnnouncement, deleteAnnouncement } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Pagination, SearchForm } from "@/components/Pagination";
import {
  Alert, Button, Card, EmptyState, Field, PageHeader, inputClass, labelClass,
} from "@/components/ui";
import { pageNumber, pageRange, searchTerm, type PageParams } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import { ADMIN_ROLES, TEACHING_ROLES } from "@/lib/roles";
import {
  announcementWhere, circuitWhere, districtWhere, regionWhere, requireScope, schoolWhere,
} from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function AnnouncementsPage({ searchParams }: { searchParams: Promise<PageParams> }) {
  const scope = await requireScope();
  const staffView = TEACHING_ROLES.includes(scope.role);
  const params = await searchParams;
  const q = searchTerm(params.q);
  const where: Prisma.AnnouncementWhereInput = {
    AND: [
      announcementWhere(scope),
      ...(q ? [{ OR: [
        { title: { contains: q, mode: "insensitive" as const } },
        { body: { contains: q, mode: "insensitive" as const } },
        { author: { name: { contains: q, mode: "insensitive" as const } } },
      ] }] : []),
    ],
  };
  const page = pageRange(pageNumber(params.page), await prisma.announcement.count({ where }));

  const [announcements, regions, districts, circuits, schools] = await Promise.all([
    prisma.announcement.findMany({
      where,
      include: {
        author: { select: { name: true, emoji: true } },
        region: { select: { name: true } },
        district: { select: { name: true } },
        circuit: { select: { name: true } },
        school: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: page.skip,
      take: page.take,
    }),
    scope.role === Role.SUPER_ADMIN ? prisma.region.findMany({ where: regionWhere(scope) }) : Promise.resolve([]),
    scope.role === Role.SUPER_ADMIN || scope.role === Role.REGION_ADMIN
      ? prisma.district.findMany({ where: districtWhere(scope) }) : Promise.resolve([]),
    ([Role.SUPER_ADMIN, Role.REGION_ADMIN, Role.DISTRICT_ADMIN] as Role[]).includes(scope.role)
      ? prisma.circuit.findMany({ where: circuitWhere(scope) }) : Promise.resolve([]),
    scope.role !== Role.SCHOOL_ADMIN && scope.role !== Role.TEACHER && scope.role !== Role.STUDENT && scope.role !== Role.PARENT
      ? prisma.school.findMany({ where: schoolWhere(scope) }) : Promise.resolve([]),
  ]);

  const audienceLabel = (item: (typeof announcements)[number]) =>
    item.school?.name ?? item.circuit?.name ?? item.district?.name ?? item.region?.name ?? "Everyone";

  return (
    <>
      <PageHeader emoji="📣" title="Announcements" subtitle="News for your part of the GES family." action={<AreaBadge compact />} />

      {staffView && (
        <Card tint="bubblegum">
          <h2 className="text-xl font-black text-ink">📢 Post an announcement</h2>
          <form action={createAnnouncement} className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Title" htmlFor="announcement-title">
              <input id="announcement-title" name="title" required minLength={3} placeholder="e.g. Sports Day is here!" className={inputClass} />
            </Field>
            <Field label="Emoji" htmlFor="announcement-emoji">
              <input id="announcement-emoji" name="emoji" defaultValue="📣" maxLength={8} className={inputClass} />
            </Field>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="announcement-body">Message</label>
              <textarea id="announcement-body" name="body" required minLength={5} rows={3} className={inputClass} placeholder="Write your news here..." />
            </div>
            {scope.role === Role.SUPER_ADMIN && (
              <>
                <Field label="Region (optional)" htmlFor="announcement-region">
                  <select id="announcement-region" name="regionId" className={inputClass}>
                    <option value="">- everyone -</option>
                    {regions.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)}
                  </select>
                </Field>
                <Field label="District (optional)" htmlFor="announcement-district">
                  <select id="announcement-district" name="districtId" className={inputClass}>
                    <option value="">- not district-specific -</option>
                    {districts.map((district) => <option key={district.id} value={district.id}>{district.name}</option>)}
                  </select>
                </Field>
                <Field label="Circuit (optional)" htmlFor="announcement-circuit">
                  <select id="announcement-circuit" name="circuitId" className={inputClass}>
                    <option value="">- not circuit-specific -</option>
                    {circuits.map((circuit) => <option key={circuit.id} value={circuit.id}>{circuit.name}</option>)}
                  </select>
                </Field>
                <Field label="School (optional)" htmlFor="announcement-school">
                  <select id="announcement-school" name="schoolId" className={inputClass}>
                    <option value="">- not school-specific -</option>
                    {schools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}
                  </select>
                </Field>
              </>
            )}
            <div className="sm:col-span-2">
              <Button type="submit" tone="grape" className="w-full text-lg">📣 Post announcement</Button>
            </div>
          </form>
        </Card>
      )}

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black text-ink">Latest news</h2>
        <SearchForm basePath="/announcements" placeholder="Search announcements" />
        {announcements.length === 0 ? (
          <EmptyState emoji="📭" message="No announcements for your area yet." />
        ) : (
          <div className="space-y-4">
            {announcements.map((item) => (
              <Card key={item.id} tint="white">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex gap-3">
                    <span className="text-4xl">{item.emoji}</span>
                    <div>
                      <h3 className="text-lg font-black text-ink">{item.title}</h3>
                      <p className="mt-1 text-sm font-semibold text-ink/70">{item.body}</p>
                    </div>
                  </div>
                  {staffView && (item.authorId === scope.id || ADMIN_ROLES.includes(scope.role)) && (
                    <form action={deleteAnnouncement}>
                      <input type="hidden" name="id" value={item.id} />
                      <Button type="submit" tone="white" title="Remove announcement" ariaLabel={`Remove announcement ${item.title}`}>🗑️</Button>
                    </form>
                  )}
                </div>
                <p className="mt-4 text-xs font-bold text-ink/50">
                  {item.author.emoji} {item.author.name} - 📍 {audienceLabel(item)} -{" "}
                  {new Date(item.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                </p>
              </Card>
            ))}
          </div>
        )}
        <Pagination page={page.page} totalPages={page.totalPages} basePath="/announcements" query={q ? { q } : {}} />
        <div className="mt-4"><Alert kind="info">🔒 Announcements are shown only to the chain they target - no neighbour&apos;s news.</Alert></div>
      </section>
    </>
  );
}
