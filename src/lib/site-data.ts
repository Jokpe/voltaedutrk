import { Prisma, Role, SiteLevel } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Scope } from "@/lib/scope";
import { baseSlug, defaultAbout, shortName, slugify } from "@/lib/site";

/** Which unique area field links a site row to its Region/District/Circuit/School. */
export function areaWhere(level: SiteLevel, areaId: string) {
  switch (level) {
    case SiteLevel.REGION:
      return { regionId: areaId };
    case SiteLevel.DISTRICT:
      return { districtId: areaId };
    case SiteLevel.CIRCUIT:
      return { circuitId: areaId };
    case SiteLevel.SCHOOL:
      return { schoolId: areaId };
  }
}

async function uniqueSlug(base: string): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const existing = await prisma.siteContent.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  throw new Error("Could not create a unique website address. Please rename this area.");
}

/**
 * Called the moment a Region / District / Circuit / School is created, and by
 * the seed for existing rows. Safe to call twice — it never overwrites edits.
 */
export async function ensureSiteContent(level: SiteLevel, areaId: string, name: string) {
  const where = areaWhere(level, areaId);
  const existing = await prisma.siteContent.findUnique({ where });
  if (existing) return existing;

  return prisma.siteContent.create({
    data: {
      level,
      ...where,
      slug: await uniqueSlug(baseSlug(name, level)),
      about: defaultAbout(level, name),
      tagline: level === SiteLevel.SCHOOL ? "Learn. Play. Grow." : `Welcome to ${name}`,
      logo: "",
      heroPhoto: "",
      headteacherName: "",
      headteacherPhoto: "",
      headteacherMessage: "",
      contactEmail: "",
      contactPhone: "",
      address: "",
    },
  });
}

/** The site row for an authenticated admin's own area. */
export async function siteForArea(level: SiteLevel, areaId: string) {
  return prisma.siteContent.findUnique({ where: areaWhere(level, areaId) });
}

/**
 * The signed-in admin's own public site, created on demand for areas that
 * existed before public websites were added. Never crosses a tenant boundary:
 * it only reads the ids carried in the session.
 */
export async function ensureSiteForScope(scope: Scope) {
  switch (scope.role) {
    case Role.REGION_ADMIN: {
      if (!scope.regionId) return null;
      const region = await prisma.region.findUnique({
        where: { id: scope.regionId },
        select: { id: true, name: true },
      });
      return region ? ensureSiteContent(SiteLevel.REGION, region.id, region.name) : null;
    }
    case Role.DISTRICT_ADMIN: {
      if (!scope.districtId) return null;
      const district = await prisma.district.findUnique({
        where: { id: scope.districtId },
        select: { id: true, name: true },
      });
      return district ? ensureSiteContent(SiteLevel.DISTRICT, district.id, district.name) : null;
    }
    case Role.CIRCUIT_ADMIN: {
      if (!scope.circuitId) return null;
      const circuit = await prisma.circuit.findUnique({
        where: { id: scope.circuitId },
        select: { id: true, name: true },
      });
      return circuit ? ensureSiteContent(SiteLevel.CIRCUIT, circuit.id, circuit.name) : null;
    }
    case Role.SCHOOL_ADMIN: {
      if (!scope.schoolId) return null;
      const school = await prisma.school.findUnique({
        where: { id: scope.schoolId },
        select: { id: true, name: true },
      });
      return school ? ensureSiteContent(SiteLevel.SCHOOL, school.id, school.name) : null;
    }
    default:
      return null;
  }
}

const SITE_INCLUDE = {
  region: { select: { name: true } },
  district: { select: { name: true, region: { select: { name: true } } } },
  circuit: {
    select: { name: true, district: { select: { name: true, region: { select: { name: true } } } } },
  },
  school: {
    select: {
      name: true,
      circuit: {
        select: { name: true, district: { select: { name: true, region: { select: { name: true } } } } },
      },
    },
  },
  news: { where: { published: true }, orderBy: { createdAt: "desc" as const }, take: 6 },
  photos: { orderBy: { createdAt: "desc" as const }, take: 12 },
} satisfies Prisma.SiteContentInclude;

export type PublicSiteRow = Prisma.SiteContentGetPayload<{ include: typeof SITE_INCLUDE }>;

export async function loadPublicSite(level: SiteLevel, slug: string): Promise<PublicSiteRow | null> {
  const site = await prisma.siteContent.findUnique({
    where: { slug: slugify(slug) },
    include: SITE_INCLUDE,
  });
  if (!site || site.level !== level || !site.published) return null;
  return site;
}

export function siteCrumbs(site: PublicSiteRow): string[] {
  switch (site.level) {
    case SiteLevel.REGION:
      return ["Ghana", site.region?.name ?? "Region"].filter(Boolean);
    case SiteLevel.DISTRICT:
      return ["Ghana", site.district?.region.name ?? "Region", site.district?.name ?? "District"];
    case SiteLevel.CIRCUIT:
      return [
        "Ghana",
        site.circuit?.district.region.name ?? "Region",
        site.circuit?.district.name ?? "District",
        site.circuit?.name ?? "Circuit",
      ];
    case SiteLevel.SCHOOL:
      return [
        "Ghana",
        site.school?.circuit.district.region.name ?? "Region",
        site.school?.circuit.district.name ?? "District",
        site.school?.circuit.name ?? "Circuit",
        site.school?.name ?? "School",
      ];
  }
}

export function siteAreaName(site: PublicSiteRow): string {
  return (
    site.school?.name ??
    site.circuit?.name ??
    site.district?.name ??
    site.region?.name ??
    "JOKPE EDUTRK"
  );
}

function schoolWhereForSite(site: PublicSiteRow): Prisma.SchoolWhereInput {
  switch (site.level) {
    case SiteLevel.REGION:
      return { circuit: { district: { regionId: site.regionId ?? "__none__" } } };
    case SiteLevel.DISTRICT:
      return { circuit: { districtId: site.districtId ?? "__none__" } };
    case SiteLevel.CIRCUIT:
      return { circuitId: site.circuitId ?? "__none__" };
    case SiteLevel.SCHOOL:
      return { id: site.schoolId ?? "__none__" };
  }
}

function averageMap(rows: { key: string; value: number }[]): Map<string, number> {
  const totals = new Map<string, { total: number; count: number }>();
  for (const row of rows) {
    const entry = totals.get(row.key) ?? { total: 0, count: 0 };
    entry.total += row.value;
    entry.count += 1;
    totals.set(row.key, entry);
  }
  return new Map(
    [...totals.entries()].map(([key, entry]) => [key, Math.round((entry.total / entry.count) * 10) / 10])
  );
}

export type Leaderboard = {
  students: { name: string; value: number }[];
  schools: { name: string; value: number }[];
  teachers: { name: string; value: number }[];
  marksCounted: number;
};

/**
 * Public leaderboard. Learner names are reduced to first name + initial so no
 * full child identity is exposed on a public website.
 */
export async function loadLeaderboard(site: PublicSiteRow): Promise<Leaderboard> {
  const schools = await prisma.school.findMany({
    where: schoolWhereForSite(site),
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  const schoolIds = schools.map((school) => school.id);
  if (!schoolIds.length) return { students: [], schools: [], teachers: [], marksCounted: 0 };

  const [students, teachers] = await Promise.all([
    prisma.user.findMany({
      where: { role: Role.STUDENT, schoolId: { in: schoolIds } },
      select: { id: true, name: true, schoolId: true },
    }),
    prisma.user.findMany({
      where: { role: Role.TEACHER, schoolId: { in: schoolIds } },
      select: { id: true, name: true, emoji: true },
    }),
  ]);

  const marks = await prisma.score.findMany({
    where: {
      studentId: { in: students.map((student) => student.id) },
      year: new Date().getUTCFullYear(),
    },
    select: { studentId: true, teacherId: true, value: true },
  });

  const studentName = new Map(students.map((student) => [student.id, student.name]));
  const studentSchool = new Map(students.map((student) => [student.id, student.schoolId]));
  const schoolName = new Map(schools.map((school) => [school.id, school.name]));
  const teacherInfo = new Map(teachers.map((teacher) => [teacher.id, teacher]));

  const studentAverages = averageMap(marks.map((mark) => ({ key: mark.studentId, value: mark.value })));
  const schoolAverages = averageMap(
    marks
      .filter((mark) => Boolean(studentSchool.get(mark.studentId)))
      .map((mark) => ({ key: studentSchool.get(mark.studentId)!, value: mark.value }))
  );
  const teacherAverages = averageMap(
    marks
      .filter((mark) => teacherInfo.has(mark.teacherId))
      .map((mark) => ({ key: mark.teacherId, value: mark.value }))
  );

  return {
    students: [...studentAverages.entries()]
      .map(([id, value]) => ({ name: shortName(studentName.get(id) ?? "Learner"), value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5),
    schools: [...schoolAverages.entries()]
      .map(([id, value]) => ({ name: schoolName.get(id) ?? "School", value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 3),
    teachers: [...teacherAverages.entries()]
      .map(([id, value]) => {
        const info = teacherInfo.get(id)!;
        return { name: `${info.emoji} ${info.name}`, value };
      })
      .sort((a, b) => b.value - a.value)
      .slice(0, 3),
    marksCounted: marks.length,
  };
}
