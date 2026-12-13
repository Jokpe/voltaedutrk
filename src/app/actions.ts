"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomInt, randomUUID } from "node:crypto";
import {
  AttendanceStatus, ClassBand, GameType, InviteStatus, Prisma, ResourceKind, Role, SiteLevel, Term,
} from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  RESOURCE_KIND_META, isClassBand, isResourceKind,
} from "@/lib/resources";
import {
  assertInScope, assertSchoolScope, getOptionalScope, inheritedScope, schoolIdFor,
  type GeoTarget, type Scope,
} from "@/lib/scope";
import { assertRoles } from "@/lib/guards";
import { getAreaSuspension } from "@/lib/suspension";
import { ADMIN_ROLES, TEACHING_ROLES, canManage } from "@/lib/roles";
import { CLASS_LEVELS, PERIODS, isPromotion, nextLevel, weightedTotal } from "@/lib/school";
import { ensureSiteContent } from "@/lib/site-data";
import { DEFAULT_ACCENT, DEFAULT_PRIMARY, isHexColor, slugify } from "@/lib/site";
import {
  INVITE_DAYS, NEXT_INVITE_ROLE, ROLE_FROM_SLUG, inviteUrl,
  effectiveStatus, type InviteResult, type JoinResult,
} from "@/lib/invite";
import {
  AVATARS, GAME_LIMITS, badgeIdsFor, calculateGameResult, dayKey, isAvatar, isGameType,
  levelFor, nextStreak, type GameReward, type GameStats,
} from "@/lib/games";
import { admissionPrefix, makeAdmissionNumber } from "@/lib/transfers";

async function begin(): Promise<Scope> {
  const scope = await getOptionalScope();
  if (!scope) redirect("/login");
  if (await getAreaSuspension(scope.id)) redirect("/suspended");
  return scope;
}

async function audit(scope: Scope, action: string, summary: string) {
  await prisma.auditLog.create({
    data: { actorId: scope.id, actorName: scope.name, action, summary },
  });
}

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function textList(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .map((value) => String(value).trim())
    .filter(Boolean);
}

function parseRole(value: string): Role {
  if (!Object.values(Role).includes(value as Role)) throw new Error("Invalid role.");
  return value as Role;
}

function parseTerm(value: string): Term {
  if (!Object.values(Term).includes(value as Term)) throw new Error("Invalid term.");
  return value as Term;
}

function parseAttendance(value: string): AttendanceStatus {
  if (!Object.values(AttendanceStatus).includes(value as AttendanceStatus))
    throw new Error("Invalid attendance status.");
  return value as AttendanceStatus;
}

function number(value: string, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Optional numeric form field: blank means "not entered", junk is an error. */
function optionalMark(value: string): number | null {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error("Enter a valid mark.");
  return z.number().min(0).max(100).parse(parsed);
}

function dateOnly(value: string): Date {
  const raw = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(value);
  return new Date(`${raw}T00:00:00.000Z`);
}

/** Upper admins own no single school; school-bound roles must match exactly. */
const SCHOOL_BOUND: Role[] = [Role.SCHOOL_ADMIN, Role.TEACHER, Role.STUDENT, Role.PARENT];
function assertManagedSchool(scope: Scope, schoolId: string | null | undefined): void {
  if (SCHOOL_BOUND.includes(scope.role)) assertSchoolScope(scope, schoolId);
}

/**
 * Validates a chosen area against the live geography tree and fills in the
 * parent ids. An admin may pick only a school; its region / district / circuit
 * are derived from the database, so a forged cross-tenant id cannot slip in
 * and every account gets the complete chain it needs to log in and see data.
 */
async function resolveGeoPlacement(input: GeoTarget): Promise<GeoTarget> {
  let regionId = input.regionId ?? null;
  let districtId = input.districtId ?? null;
  let circuitId = input.circuitId ?? null;
  const schoolId = input.schoolId ?? null;

  if (schoolId) {
    const school = await prisma.school.findUnique({
      where: { id: schoolId },
      select: {
        circuitId: true,
        circuit: {
          select: { districtId: true, district: { select: { regionId: true } } },
        },
      },
    });
    if (!school) throw new Error("That school does not exist.");
    if (circuitId && school.circuitId !== circuitId)
      throw new Error("That school is not in the selected circuit.");
    if (districtId && school.circuit.districtId !== districtId)
      throw new Error("That school is not in the selected district.");
    if (regionId && school.circuit.district.regionId !== regionId)
      throw new Error("That school is not in the selected region.");
    circuitId = school.circuitId;
    districtId = school.circuit.districtId;
    regionId = school.circuit.district.regionId;
  } else if (circuitId) {
    const circuit = await prisma.circuit.findUnique({
      where: { id: circuitId },
      select: { districtId: true, district: { select: { regionId: true } } },
    });
    if (!circuit) throw new Error("That circuit does not exist.");
    if (districtId && circuit.districtId !== districtId)
      throw new Error("That circuit is not in the selected district.");
    if (regionId && circuit.district.regionId !== regionId)
      throw new Error("That circuit is not in the selected region.");
    districtId = circuit.districtId;
    regionId = circuit.district.regionId;
  } else if (districtId) {
    const district = await prisma.district.findUnique({
      where: { id: districtId },
      select: { regionId: true },
    });
    if (!district) throw new Error("That district does not exist.");
    if (regionId && district.regionId !== regionId)
      throw new Error("That district is not in the selected region.");
    regionId = district.regionId;
  }

  return { regionId, districtId, circuitId, schoolId };
}

/** A person only carries the levels their role actually belongs to. */
function trimGeoForRole(role: Role, geo: GeoTarget): GeoTarget {
  switch (role) {
    case Role.SUPER_ADMIN:
      return { regionId: null, districtId: null, circuitId: null, schoolId: null };
    case Role.REGION_ADMIN:
      return { regionId: geo.regionId ?? null, districtId: null, circuitId: null, schoolId: null };
    case Role.DISTRICT_ADMIN:
      return { regionId: geo.regionId ?? null, districtId: geo.districtId ?? null, circuitId: null, schoolId: null };
    case Role.CIRCUIT_ADMIN:
      return {
        regionId: geo.regionId ?? null,
        districtId: geo.districtId ?? null,
        circuitId: geo.circuitId ?? null,
        schoolId: null,
      };
    default:
      return {
        regionId: geo.regionId ?? null,
        districtId: geo.districtId ?? null,
        circuitId: geo.circuitId ?? null,
        schoolId: geo.schoolId ?? null,
      };
  }
}

/** The area every role must select before the account can be used. */
function assertRolePlacement(role: Role, geo: GeoTarget): void {
  if (role === Role.REGION_ADMIN && !geo.regionId)
    throw new Error("Choose the region this person will manage.");
  if (role === Role.DISTRICT_ADMIN && !geo.districtId)
    throw new Error("Choose the district this person will manage.");
  if (role === Role.CIRCUIT_ADMIN && !geo.circuitId)
    throw new Error("Choose the circuit this person will manage.");
  if (SCHOOL_BOUND.includes(role) && !geo.schoolId)
    throw new Error("Choose the school this person belongs to.");
}

/** Optional free text with a hard length limit, blank => null. */
function bounded(value: string, max: number): string | null {
  return value ? z.string().max(max).parse(value) : null;
}

/** Only http(s) links are allowed in resource cards; never javascript: or data:. */
function safeLink(value: string): string {
  const parsed = new URL(z.url().parse(value));
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Links must start with http:// or https://.");
  }
  return parsed.toString();
}

const IMAGE_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

/** Writes an uploaded image under public/uploads and returns its public URL. */
async function saveSiteImage(file: FormDataEntryValue | null, label: string): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > 5 * 1024 * 1024) throw new Error(`${label} must be 5 MB or smaller.`);
  const extension = IMAGE_EXT[file.type];
  if (!extension) throw new Error(`${label} must be a PNG, JPG, WEBP or GIF image.`);
  const directory = path.join(process.cwd(), "public", "uploads");
  await mkdir(directory, { recursive: true });
  const filename = `${randomUUID()}.${extension}`;
  await writeFile(path.join(directory, filename), Buffer.from(await file.arrayBuffer()));
  return `/uploads/${filename}`;
}

const RESOURCE_EXT: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

type SavedResourceFile = {
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

/**
 * Writes a developer resource to public/uploads/resources. The type and size
 * are checked against the same table the browser uses for its accept hint.
 */
async function saveDeveloperFile(
  file: FormDataEntryValue | null,
  kind: ResourceKind
): Promise<SavedResourceFile | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  const meta = RESOURCE_KIND_META[kind];
  if (!meta.mime.length) throw new Error(`${meta.label} resources cannot have a file upload.`);
  if (file.size > meta.maxBytes) {
    throw new Error(`${meta.label} must be ${Math.round(meta.maxBytes / (1024 * 1024))} MB or smaller.`);
  }
  if (!meta.mime.includes(file.type)) throw new Error(`That file is not a valid ${meta.label} file.`);
  const extension = RESOURCE_EXT[file.type];
  if (!extension) throw new Error(`That ${meta.label} format is not supported.`);

  const directory = path.join(process.cwd(), "public", "uploads", "resources");
  await mkdir(directory, { recursive: true });
  const filename = `${randomUUID()}.${extension}`;
  await writeFile(path.join(directory, filename), Buffer.from(await file.arrayBuffer()));
  return {
    url: `/uploads/resources/${filename}`,
    fileName: path.basename(file.name).slice(0, 160) || `resource.${extension}`,
    mimeType: file.type,
    sizeBytes: file.size,
  };
}

/** Best-effort cleanup of a local upload; external links are ignored. */
async function removeDeveloperFile(url: string | null | undefined) {
  if (!url || !url.startsWith("/uploads/resources/")) return;
  try {
    await unlink(path.join(process.cwd(), "public", url));
  } catch {
    // The file may already be gone; the database row is still removed below.
  }
}

function parseResourceKind(value: string): ResourceKind {
  if (!isResourceKind(value)) throw new Error("Choose a resource type.");
  return value as ResourceKind;
}

function parseClassBand(value: string): ClassBand | null {
  if (!value) return null;
  if (!isClassBand(value)) throw new Error("Choose KG, Primary, JHS or SHS.");
  return value as ClassBand;
}

async function validSubjectId(value: string): Promise<string | null> {
  if (!value) return null;
  // National resources use national subjects, never one school's private subject.
  const subject = await prisma.subject.findFirst({
    where: { id: value, schoolId: null },
    select: { id: true },
  });
  if (!subject) throw new Error("Choose a valid national subject.");
  return subject.id;
}

/** The caller's own school site; creates it if the school predates this feature. */
async function ownSchoolSite(scope: Scope) {
  const schoolId = schoolIdFor(scope);
  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { name: true },
  });
  if (!school) throw new Error("Your school could not be found.");
  const site = await ensureSiteContent(SiteLevel.SCHOOL, schoolId, school.name);
  assertSchoolScope(scope, site.schoolId);
  return site;
}

function refresh() {
  for (const path of [
    "/dashboard",
    "/manage/control",
    "/manage/regions",
    "/manage/districts",
    "/manage/circuits",
    "/manage/schools",
    "/manage/users",
    "/manage/classes",
    "/manage/subjects",
    "/manage/resources",
    "/manage/resources/quiz",
    "/teaching/scores",
    "/teaching/attendance",
    "/teaching/assignments",
    "/teaching/performance",
    "/learning/results",
    "/learning/attendance",
    "/learning/timetable",
    "/learning/resources",
    "/learning/games",
    "/learning/games/daily",
    "/learning/games/memory",
    "/learning/games/spelling",
    "/learning/games/science",
    "/school",
    "/school/subjects",
    "/school/promote",
    "/school/timetable",
    "/school/site",
    "/site",
    "/r",
    "/d",
    "/c",
    "/s",
    "/announcements",
    "/profile",
    "/audit",
    "/transfers",
    "/invites",
    "/suspended",
  ]) {
    revalidatePath(path);
  }
}

/* ------------------------------------------------------------------ */
/* Geography: Region → District → Circuit → School                     */
/* ------------------------------------------------------------------ */

export async function createRegion(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SUPER_ADMIN]);
  const data = z
    .object({ name: z.string().min(2), code: z.string().min(2).max(10) })
    .parse({ name: text(formData, "name"), code: text(formData, "code").toUpperCase() });
  const pending = text(formData, "pending") === "1";
  const region = await prisma.region.create({ data: { ...data, approved: !pending } });
  await ensureSiteContent(SiteLevel.REGION, region.id, region.name);
  await audit(
    scope,
    pending ? "QUEUE_REGION" : "CREATE_REGION",
    pending
      ? `Queued region ${data.name} for approval (+ public site)`
      : `Created region ${data.name} (+ public site)`
  );
  refresh();
}

/**
 * Control Room switch for a Region, District or School. Suspending is
 * reversible: the row and every record inside it stay exactly where they are.
 */
export async function setAreaSuspension(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SUPER_ADMIN]);
  const level = z.enum(["REGION", "DISTRICT", "SCHOOL"]).parse(text(formData, "level"));
  const id = z.string().min(1).parse(text(formData, "id"));
  const suspend = text(formData, "action") !== "restore";
  const reason = bounded(text(formData, "reason"), 240);
  const data = {
    suspendedAt: suspend ? new Date() : null,
    suspendedReason: suspend ? reason ?? "Paused by the Super Admin." : null,
  };

  let name = "";
  if (level === "REGION") {
    const target = await prisma.region.findUnique({ where: { id }, select: { name: true } });
    if (!target) throw new Error("Region not found.");
    name = target.name;
    await prisma.region.update({ where: { id }, data });
  } else if (level === "DISTRICT") {
    const target = await prisma.district.findUnique({ where: { id }, select: { name: true } });
    if (!target) throw new Error("District not found.");
    name = target.name;
    await prisma.district.update({ where: { id }, data });
  } else {
    const target = await prisma.school.findUnique({ where: { id }, select: { name: true } });
    if (!target) throw new Error("School not found.");
    name = target.name;
    await prisma.school.update({ where: { id }, data });
  }

  await audit(
    scope,
    suspend ? "SUSPEND_AREA" : "RESTORE_AREA",
    `${suspend ? "Suspended" : "Restored"} ${level.toLowerCase()} ${name}${suspend && reason ? `: ${reason}` : ""}`
  );
  refresh();
}

/** Switches on a region that was queued from the Control Room. */
export async function approveRegion(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SUPER_ADMIN]);
  const id = z.string().min(1).parse(text(formData, "id"));
  const region = await prisma.region.update({
    where: { id },
    data: { approved: true },
  });
  await audit(scope, "APPROVE_REGION", `Approved region ${region.name}`);
  refresh();
}

/** A national announcement: no region / district / circuit / school target. */
export async function broadcastAnnouncement(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SUPER_ADMIN]);
  const title = z.string().min(3).parse(text(formData, "title"));
  const body = z.string().min(5).parse(text(formData, "body"));
  const emoji = text(formData, "emoji") || "📢";

  await prisma.announcement.create({
    data: { title, body, emoji, authorId: scope.id },
  });
  await audit(scope, "BROADCAST_ANNOUNCEMENT", `Sent to every user: ${title}`);
  refresh();
}

export async function deleteRegion(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SUPER_ADMIN]);
  const id = text(formData, "id");
  if ((await prisma.district.count({ where: { regionId: id } })) > 0)
    throw new Error("Remove the districts in this region first.");
  await prisma.region.delete({ where: { id } });
  await audit(scope, "DELETE_REGION", `Deleted region ${id}`);
  refresh();
}

export async function createDistrict(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SUPER_ADMIN, Role.REGION_ADMIN]);
  const regionId = scope.role === Role.SUPER_ADMIN ? text(formData, "regionId") : (scope.regionId ?? "");
  const data = z
    .object({ name: z.string().min(2), code: z.string().min(2).max(10), regionId: z.string().min(1) })
    .parse({ name: text(formData, "name"), code: text(formData, "code").toUpperCase(), regionId });
  const region = await prisma.region.findUnique({ where: { id: data.regionId } });
  if (!region) throw new Error("Region not found.");
  assertInScope(scope, { regionId: region.id });
  const district = await prisma.district.create({ data });
  await ensureSiteContent(SiteLevel.DISTRICT, district.id, district.name);
  await audit(scope, "CREATE_DISTRICT", `Created district ${data.name} (+ public site)`);
  refresh();
}

export async function deleteDistrict(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SUPER_ADMIN, Role.REGION_ADMIN]);
  const district = await prisma.district.findUnique({ where: { id: text(formData, "id") } });
  if (!district) throw new Error("District not found.");
  assertInScope(scope, district);
  if ((await prisma.circuit.count({ where: { districtId: district.id } })) > 0)
    throw new Error("Remove the circuits in this district first.");
  await prisma.district.delete({ where: { id: district.id } });
  await audit(scope, "DELETE_DISTRICT", `Deleted district ${district.name}`);
  refresh();
}

export async function createCircuit(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SUPER_ADMIN, Role.REGION_ADMIN, Role.DISTRICT_ADMIN]);
  const districtId =
    scope.role === Role.SUPER_ADMIN || scope.role === Role.REGION_ADMIN
      ? text(formData, "districtId")
      : (scope.districtId ?? "");
  const data = z
    .object({ name: z.string().min(2), code: z.string().min(2).max(10), districtId: z.string().min(1) })
    .parse({ name: text(formData, "name"), code: text(formData, "code").toUpperCase(), districtId });
  const district = await prisma.district.findUnique({ where: { id: data.districtId } });
  if (!district) throw new Error("District not found.");
  assertInScope(scope, district);
  const circuit = await prisma.circuit.create({ data });
  await ensureSiteContent(SiteLevel.CIRCUIT, circuit.id, circuit.name);
  await audit(scope, "CREATE_CIRCUIT", `Created circuit ${data.name} (+ public site)`);
  refresh();
}

export async function deleteCircuit(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SUPER_ADMIN, Role.REGION_ADMIN, Role.DISTRICT_ADMIN]);
  const circuit = await prisma.circuit.findUnique({ where: { id: text(formData, "id") } });
  if (!circuit) throw new Error("Circuit not found.");
  assertInScope(scope, circuit);
  if ((await prisma.school.count({ where: { circuitId: circuit.id } })) > 0)
    throw new Error("Move or remove the schools in this circuit first.");
  await prisma.circuit.delete({ where: { id: circuit.id } });
  await audit(scope, "DELETE_CIRCUIT", `Deleted circuit ${circuit.name}`);
  refresh();
}

export async function createSchool(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SUPER_ADMIN, Role.REGION_ADMIN, Role.DISTRICT_ADMIN, Role.CIRCUIT_ADMIN]);
  const circuitId = scope.role === Role.CIRCUIT_ADMIN ? (scope.circuitId ?? "") : text(formData, "circuitId");
  const data = z
    .object({ name: z.string().min(2), code: z.string().min(2).max(20), circuitId: z.string().min(1) })
    .parse({ name: text(formData, "name"), code: text(formData, "code").toUpperCase(), circuitId });
  const circuit = await prisma.circuit.findUnique({ where: { id: data.circuitId } });
  if (!circuit) throw new Error("Circuit not found.");
  assertInScope(scope, circuit);
  const school = await prisma.school.create({ data: { ...data, districtId: circuit.districtId } });
  await ensureSiteContent(SiteLevel.SCHOOL, school.id, school.name);
  await audit(scope, "CREATE_SCHOOL", `Created school ${data.name} (+ public site)`);
  refresh();
}

export async function deleteSchool(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SUPER_ADMIN, Role.REGION_ADMIN, Role.DISTRICT_ADMIN, Role.CIRCUIT_ADMIN]);
  const school = await prisma.school.findUnique({ where: { id: text(formData, "id") } });
  if (!school) throw new Error("School not found.");
  assertInScope(scope, school);
  if ((await prisma.user.count({ where: { schoolId: school.id } })) > 0)
    throw new Error("Remove the people in this school first.");
  const [registrations, transfers] = await Promise.all([
    prisma.schoolRegistration.count({ where: { schoolId: school.id } }),
    prisma.transferRequest.count({
      where: { OR: [{ fromSchoolId: school.id }, { toSchoolId: school.id }] },
    }),
  ]);
  if (registrations + transfers > 0)
    throw new Error("This school has learner history in a transfer archive. Suspend it in the Control Room instead of deleting it.");
  await prisma.school.delete({ where: { id: school.id } });
  await audit(scope, "DELETE_SCHOOL", `Deleted school ${school.name}`);
  refresh();
}

/* ------------------------------------------------------------------ */
/* People, classes and subjects                                        */
/* ------------------------------------------------------------------ */

/** Atomic per-school/year counter used for a fresh, school-scoped student ID. */
async function issueAdmissionNumber(schoolId: string, year: number) {
  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { name: true, code: true },
  });
  if (!school) throw new Error("School not found.");
  const sequence = await prisma.schoolSequence.upsert({
    where: { schoolId_year: { schoolId, year } },
    update: { value: { increment: 1 } },
    create: { schoolId, year, prefix: admissionPrefix(school.code), value: 1 },
  });
  return {
    admissionNumber: makeAdmissionNumber(sequence.prefix, year, sequence.value),
    schoolName: school.name,
  };
}

export async function createUser(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [...ADMIN_ROLES, Role.TEACHER]);

  const role = parseRole(text(formData, "role"));
  if (!canManage(scope.role, role)) throw new Error("You cannot create that role.");

  const name = z.string().min(2).parse(text(formData, "name"));
  const email = z.email().parse(text(formData, "email").toLowerCase());
  const password = z.string().min(8).parse(text(formData, "password"));
  const emoji = text(formData, "emoji") || "🙂";
  const phone = text(formData, "phone") || null;

  const geo: GeoTarget = inheritedScope(scope);
  if (scope.role === Role.SUPER_ADMIN) {
    geo.regionId = text(formData, "regionId") || null;
    geo.districtId = text(formData, "districtId") || null;
    geo.circuitId = text(formData, "circuitId") || null;
    geo.schoolId = text(formData, "schoolId") || null;
  } else if (scope.role === Role.REGION_ADMIN) {
    geo.districtId = text(formData, "districtId") || null;
    geo.circuitId = text(formData, "circuitId") || null;
    geo.schoolId = text(formData, "schoolId") || null;
  } else if (scope.role === Role.DISTRICT_ADMIN) {
    geo.circuitId = text(formData, "circuitId") || null;
    geo.schoolId = text(formData, "schoolId") || null;
  } else if (scope.role === Role.CIRCUIT_ADMIN) {
    geo.schoolId = text(formData, "schoolId") || null;
  }
  const resolved = await resolveGeoPlacement(geo);
  Object.assign(geo, resolved);

  assertInScope(scope, geo);
  // Region / district / circuit admins own no single school, so only
  // school-bound creators are pinned to their own school here.
  assertManagedSchool(scope, geo.schoolId);
  assertRolePlacement(role, geo);
  const placement = trimGeoForRole(role, geo);

  let classId: string | null = text(formData, "classId") || null;
  const classIds = role === Role.TEACHER
    ? [...new Set([classId, ...textList(formData, "classIds")])].filter(Boolean) as string[]
    : [];
  for (const id of [...classIds, classId].filter(Boolean) as string[]) {
    const schoolClass = await prisma.schoolClass.findUnique({ where: { id } });
    if (!schoolClass || (placement.schoolId && schoolClass.schoolId !== placement.schoolId))
      throw new Error("A chosen class is outside this school.");
  }
  if (role === Role.STUDENT && !classId) throw new Error("Please choose a class for the learner.");

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role,
      emoji,
      phone,
      regionId: placement.regionId,
      districtId: placement.districtId,
      circuitId: placement.circuitId,
      schoolId: placement.schoolId,
      classId: role === Role.STUDENT ? classId : null,
    },
  });

  if (role === Role.STUDENT && classId) {
    const profile = await prisma.student.create({ data: { userId: user.id } });
    const year = new Date().getUTCFullYear();
    await prisma.enrollment.create({
      data: { studentId: profile.id, classId, year, active: true },
    });
    const admission = await issueAdmissionNumber(placement.schoolId!, year);
    await prisma.schoolRegistration.create({
      data: {
        studentUserId: user.id,
        schoolId: placement.schoolId!,
        schoolName: admission.schoolName,
        admissionNumber: admission.admissionNumber,
        status: "ACTIVE",
      },
    });
  }
  if (role === Role.TEACHER) {
    await prisma.teacher.create({ data: { userId: user.id } });
    for (const id of classIds) await prisma.teacherClass.create({ data: { teacherId: user.id, classId: id } });
  }
  if (role === Role.PARENT) {
    for (const childId of textList(formData, "childIds")) {
      const child = await prisma.user.findUnique({ where: { id: childId } });
      if (!child || child.role !== Role.STUDENT) throw new Error("Invalid child selected.");
      assertInScope(scope, { schoolId: child.schoolId });
      assertManagedSchool(scope, child.schoolId);
      await prisma.parentStudent.create({ data: { parentId: user.id, studentId: childId } });
    }
  }

  await audit(scope, "CREATE_USER", `Created ${role.toLowerCase()} ${name}`);
  refresh();
}

export async function toggleUserActive(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [...ADMIN_ROLES, Role.TEACHER]);
  const id = text(formData, "id");
  if (id === scope.id) throw new Error("You cannot change your own account.");
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw new Error("User not found.");
  if (!canManage(scope.role, target.role)) throw new Error("You cannot manage that user.");
  assertInScope(scope, target);
  assertManagedSchool(scope, target.schoolId);
  await prisma.user.update({ where: { id }, data: { active: !target.active } });
  await audit(scope, "TOGGLE_USER", `${target.active ? "Suspended" : "Reinstated"} ${target.name}`);
  refresh();
}

export async function deleteUser(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [...ADMIN_ROLES, Role.TEACHER]);
  const id = text(formData, "id");
  if (id === scope.id) throw new Error("You cannot delete your own account.");
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw new Error("User not found.");
  if (!canManage(scope.role, target.role)) throw new Error("You cannot manage that user.");
  assertInScope(scope, target);
  assertManagedSchool(scope, target.schoolId);

  // A learner's record is never erased. Scores, attendance, enrolments and the
  // school registration are part of the permanent footprint, so "delete"
  // becomes "deactivate" for any learner with history.
  if (target.role === Role.STUDENT) {
    const [scores, attendance, enrollments, registrations, transfers] = await Promise.all([
      prisma.score.count({ where: { studentId: id } }),
      prisma.attendance.count({ where: { studentId: id } }),
      prisma.student.findUnique({ where: { userId: id }, select: { _count: { select: { enrollments: true } } } }),
      prisma.schoolRegistration.count({ where: { studentUserId: id } }),
      prisma.transferRequest.count({ where: { studentUserId: id } }),
    ]);
    if (scores + attendance + (enrollments?._count.enrollments ?? 0) + registrations + transfers > 0) {
      await prisma.user.update({ where: { id }, data: { active: false } });
      await audit(
        scope,
        "DEACTIVATE_USER",
        `Deactivated ${target.name} instead of deleting their permanent learner record`
      );
      refresh();
      return;
    }
  }

  const [scores, attendance, assignments, resources, announcements] = await Promise.all([
    prisma.score.count({ where: { teacherId: id } }),
    prisma.attendance.count({ where: { teacherId: id } }),
    prisma.assignment.count({ where: { teacherId: id } }),
    prisma.resource.count({ where: { uploadedById: id } }),
    prisma.announcement.count({ where: { authorId: id } }),
  ]);
  if (scores + attendance + assignments + resources + announcements > 0)
    throw new Error("This person has teaching records. Reassign them before deleting the account.");
  await prisma.user.delete({ where: { id } });
  await audit(scope, "DELETE_USER", `Deleted ${target.name}`);
  refresh();
}

export async function updateProfile(formData: FormData) {
  const scope = await begin();
  const name = z.string().min(2).parse(text(formData, "name"));
  const emoji = text(formData, "emoji") || "🙂";
  const phone = text(formData, "phone") || null;
  await prisma.user.update({ where: { id: scope.id }, data: { name, emoji, phone } });
  await audit(scope, "UPDATE_PROFILE", `Updated profile: ${name}`);
  refresh();
}

export async function createClass(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SCHOOL_ADMIN, Role.TEACHER]);
  const name = z.string().min(2).parse(text(formData, "name"));
  const level = text(formData, "level");
  if (!(CLASS_LEVELS as readonly string[]).includes(level))
    throw new Error("Choose a valid level (KG 1 to SHS 3).");
  const schoolId = schoolIdFor(scope);
  await prisma.schoolClass.create({ data: { name, level, schoolId } });
  await audit(scope, "CREATE_CLASS", `Created class ${name}`);
  refresh();
}

export async function deleteClass(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SCHOOL_ADMIN, Role.TEACHER]);
  const schoolClass = await prisma.schoolClass.findUnique({ where: { id: text(formData, "id") } });
  if (!schoolClass) throw new Error("Class not found.");
  assertInScope(scope, schoolClass);
  const [learners, scores, attendance, enrollments, assignments, transfers] = await Promise.all([
    prisma.user.count({ where: { classId: schoolClass.id } }),
    prisma.score.count({ where: { classId: schoolClass.id } }),
    prisma.attendance.count({ where: { classId: schoolClass.id } }),
    prisma.enrollment.count({ where: { classId: schoolClass.id } }),
    prisma.assignment.count({ where: { classId: schoolClass.id } }),
    prisma.transferRequest.count({
      where: { OR: [{ fromClassId: schoolClass.id }, { toClassId: schoolClass.id }] },
    }),
  ]);
  if (learners + scores + attendance + enrollments + assignments + transfers > 0)
    throw new Error(
      "This class has learners or history. Move the learners and keep the class so old scores and attendance stay intact."
    );
  await prisma.schoolClass.delete({ where: { id: schoolClass.id } });
  await audit(scope, "DELETE_CLASS", `Deleted class ${schoolClass.name}`);
  refresh();
}

export async function createSubject(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, ADMIN_ROLES);
  const name = z.string().min(2).parse(text(formData, "name"));
  const code = z.string().min(2).max(10).parse(text(formData, "code").toUpperCase());
  const emoji = text(formData, "emoji") || "📘";
  const schoolId = scope.role === Role.SUPER_ADMIN ? text(formData, "schoolId") || null : scope.schoolId ?? null;
  if (schoolId) {
    const school = await prisma.school.findUnique({ where: { id: schoolId } });
    if (!school) throw new Error("School not found.");
    assertInScope(scope, school);
  }
  await prisma.subject.create({ data: { name, code, emoji, schoolId } });
  await audit(scope, "CREATE_SUBJECT", `Created subject ${name}`);
  refresh();
}

export async function deleteSubject(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, ADMIN_ROLES);
  const subject = await prisma.subject.findUnique({ where: { id: text(formData, "id") } });
  if (!subject) throw new Error("Subject not found.");
  if (subject.schoolId) assertInScope(scope, { schoolId: subject.schoolId });
  else if (scope.role !== Role.SUPER_ADMIN) throw new Error("This subject belongs to national admin.");
  if ((await prisma.assignment.count({ where: { subjectId: subject.id } })) > 0)
    throw new Error("Remove assignments using this subject first.");
  await prisma.subject.delete({ where: { id: subject.id } });
  await audit(scope, "DELETE_SUBJECT", `Deleted subject ${subject.name}`);
  refresh();
}

/* ------------------------------------------------------------------ */
/* School desk: teachers, learners, class subjects, promotion, timetable */
/* ------------------------------------------------------------------ */

/** Attach subjects (and optionally teachers) to one class in this school. */
export async function assignSubjectsToClass(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SCHOOL_ADMIN]);
  const classId = text(formData, "classId");
  const schoolClass = await prisma.schoolClass.findUnique({ where: { id: classId } });
  if (!schoolClass) throw new Error("Class not found.");
  assertSchoolScope(scope, schoolClass.schoolId);

  const subjectIds = [...new Set(textList(formData, "subjectIds"))];
  if (!subjectIds.length) throw new Error("Tick at least one subject.");

  for (const subjectId of subjectIds) {
    const subject = await prisma.subject.findUnique({ where: { id: subjectId } });
    if (!subject) throw new Error("Subject not found.");
    if (subject.schoolId && subject.schoolId !== schoolClass.schoolId)
      throw new Error("That subject belongs to another school.");

    const teacherId = text(formData, `teacher_${subjectId}`) || null;
    if (teacherId) {
      const teacher = await prisma.user.findUnique({ where: { id: teacherId } });
      if (!teacher || teacher.role !== Role.TEACHER || teacher.schoolId !== schoolClass.schoolId)
        throw new Error("Choose a teacher from this school.");
    }

    await prisma.classSubject.upsert({
      where: { classId_subjectId: { classId, subjectId } },
      update: { teacherId },
      create: { classId, subjectId, teacherId },
    });
  }

  await audit(scope, "ASSIGN_SUBJECTS", `Assigned ${subjectIds.length} subject(s) to ${schoolClass.name}`);
  refresh();
}

export async function removeClassSubject(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SCHOOL_ADMIN]);
  const link = await prisma.classSubject.findUnique({
    where: { id: text(formData, "id") },
    include: { class: true },
  });
  if (!link) throw new Error("Assignment not found.");
  assertSchoolScope(scope, link.class.schoolId);
  await prisma.classSubject.delete({ where: { id: link.id } });
  await audit(scope, "REMOVE_CLASS_SUBJECT", `Removed a subject from ${link.class.name}`);
  refresh();
}

/**
 * Moves learners to the next class level. Both classes must be in the caller's
 * school and the target must be further along the KG1 → SHS3 ladder.
 */
export async function promoteStudents(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SCHOOL_ADMIN]);
  const schoolId = schoolIdFor(scope);
  const fromId = text(formData, "classId");
  const toId = text(formData, "targetClassId");
  if (!fromId || !toId || fromId === toId) throw new Error("Choose two different classes.");

  const [from, to] = await Promise.all([
    prisma.schoolClass.findUnique({ where: { id: fromId } }),
    prisma.schoolClass.findUnique({ where: { id: toId } }),
  ]);
  if (!from || !to) throw new Error("Class not found.");
  assertSchoolScope(scope, from.schoolId);
  assertSchoolScope(scope, to.schoolId);
  if (!isPromotion(from.level, to.level))
    throw new Error(`${from.name} (${from.level}) can only be promoted to ${nextLevel(from.level) ?? "graduation"}.`);

  const studentIds = [...new Set(textList(formData, "studentIds"))];
  if (!studentIds.length) throw new Error("Tick at least one learner to promote.");
  const year = number(text(formData, "year"), new Date().getUTCFullYear());

  for (const studentId of studentIds) {
    const student = await prisma.user.findUnique({
      where: { id: studentId },
      include: { studentProfile: true },
    });
    if (!student || student.role !== Role.STUDENT || student.classId !== fromId)
      throw new Error("A chosen learner is not in the starting class.");
    assertSchoolScope(scope, student.schoolId);

    await prisma.user.update({ where: { id: student.id }, data: { classId: toId } });
    if (student.studentProfile) {
      await prisma.enrollment.updateMany({
        where: { studentId: student.studentProfile.id, active: true },
        data: { active: false },
      });
      await prisma.enrollment.upsert({
        where: { studentId_classId_year: { studentId: student.studentProfile.id, classId: toId, year } },
        update: { active: true },
        create: { studentId: student.studentProfile.id, classId: toId, year, active: true },
      });
    }
  }

  await audit(scope, "PROMOTE_STUDENTS", `Promoted ${studentIds.length} learner(s): ${from.name} → ${to.name}`);
  refresh();
}

/** One weekly lesson slot; day 1 = Monday, period 1 = 08:00. */
export async function createTimetableEntry(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SCHOOL_ADMIN]);
  const schoolId = schoolIdFor(scope);
  const classId = text(formData, "classId");
  const subjectId = text(formData, "subjectId");
  const dayOfWeek = z.number().int().min(1).max(5).parse(number(text(formData, "dayOfWeek"), 0));
  const period = z.number().int().min(1).max(PERIODS.length).parse(number(text(formData, "period"), 0));
  const slot = PERIODS.find((item) => item.period === period)!;
  const startTime = text(formData, "startTime") || slot.startTime;
  const endTime = text(formData, "endTime") || slot.endTime;

  const schoolClass = await prisma.schoolClass.findUnique({ where: { id: classId } });
  if (!schoolClass) throw new Error("Class not found.");
  assertSchoolScope(scope, schoolClass.schoolId);

  const subject = await prisma.subject.findUnique({ where: { id: subjectId } });
  if (!subject) throw new Error("Subject not found.");
  if (subject.schoolId && subject.schoolId !== schoolId)
    throw new Error("That subject belongs to another school.");

  const teacherId = text(formData, "teacherId") || null;
  if (teacherId) {
    const teacher = await prisma.user.findUnique({ where: { id: teacherId } });
    if (!teacher || teacher.role !== Role.TEACHER || teacher.schoolId !== schoolId)
      throw new Error("Choose a teacher from this school.");
  }

  await prisma.timetableEntry.upsert({
    where: { classId_dayOfWeek_period: { classId, dayOfWeek, period } },
    update: { schoolId, subjectId, teacherId, startTime, endTime },
    create: { schoolId, classId, subjectId, teacherId, dayOfWeek, period, startTime, endTime },
  });
  await audit(scope, "CREATE_TIMETABLE", `Timetable: ${schoolClass.name}, day ${dayOfWeek}, period ${period}`);
  refresh();
}

export async function deleteTimetableEntry(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SCHOOL_ADMIN]);
  const entry = await prisma.timetableEntry.findUnique({
    where: { id: text(formData, "id") },
    include: { class: true },
  });
  if (!entry) throw new Error("Timetable entry not found.");
  assertSchoolScope(scope, entry.class.schoolId);
  await prisma.timetableEntry.delete({ where: { id: entry.id } });
  await audit(scope, "DELETE_TIMETABLE", `Removed a timetable slot from ${entry.class.name}`);
  refresh();
}

/* ------------------------------------------------------------------ */
/* Teaching: scores, attendance, assignments                           */
/* ------------------------------------------------------------------ */

async function teachingContext(scope: Scope, classId: string) {
  const schoolClass = await prisma.schoolClass.findUnique({
    where: { id: classId },
    include: { school: true },
  });
  if (!schoolClass) throw new Error("Class not found.");
  assertInScope(scope, schoolClass);
  assertSchoolScope(scope, schoolClass.schoolId);
  if (scope.role === Role.TEACHER) {
    const link = await prisma.teacherClass.findUnique({
      where: { teacherId_classId: { teacherId: scope.id, classId } },
    });
    if (!link) throw new Error("You are not assigned to that class.");
  }
  return schoolClass;
}

async function ensureStudentInClass(scope: Scope, studentId: string, classId: string) {
  const student = await prisma.user.findUnique({ where: { id: studentId } });
  if (!student || student.role !== Role.STUDENT || student.classId !== classId)
    throw new Error("That learner is not in this class.");
  assertSchoolScope(scope, student.schoolId);
  return student;
}

export async function saveScore(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, TEACHING_ROLES);
  const studentId = text(formData, "studentId");
  const subjectId = text(formData, "subjectId");
  const classId = text(formData, "classId");
  const term = parseTerm(text(formData, "term"));
  const year = number(text(formData, "year"), new Date().getUTCFullYear());

  await teachingContext(scope, classId);
  const student = await ensureStudentInClass(scope, studentId, classId);
  const classwork = optionalMark(text(formData, "classwork"));
  const exam = optionalMark(text(formData, "exam"));
  if (classwork === null || exam === null)
    throw new Error("Enter both marks: classwork (30%) and exam (70%).");
  const total = weightedTotal(classwork, exam);

  await prisma.score.upsert({
    where: { studentId_subjectId_term_year: { studentId, subjectId, term, year } },
    update: { value: total, classwork, exam, teacherId: scope.id, classId },
    create: { studentId, subjectId, classId, term, year, value: total, classwork, exam, teacherId: scope.id },
  });
  await audit(scope, "SAVE_SCORE", `Saved ${total} (30/70) for ${student.name}`);
  refresh();
}

export async function saveAttendance(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, TEACHING_ROLES);
  const studentId = text(formData, "studentId");
  const classId = text(formData, "classId");
  const date = dateOnly(text(formData, "date"));
  const status = parseAttendance(text(formData, "status"));
  const note = text(formData, "note") || null;

  await teachingContext(scope, classId);
  const student = await ensureStudentInClass(scope, studentId, classId);
  await prisma.attendance.upsert({
    where: { studentId_date: { studentId, date } },
    update: { status, note, teacherId: scope.id, classId },
    create: { studentId, classId, date, status, note, teacherId: scope.id },
  });
  await audit(scope, "SAVE_ATTENDANCE", `Marked ${student.name}: ${status}`);
  refresh();
}

/** One click on a learner's status chip saves the register entry. */
export async function markAttendance(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, TEACHING_ROLES);
  const studentId = text(formData, "studentId");
  const classId = text(formData, "classId");
  const date = dateOnly(text(formData, "date"));
  const status = parseAttendance(text(formData, "status"));

  await teachingContext(scope, classId);
  const student = await ensureStudentInClass(scope, studentId, classId);
  await prisma.attendance.upsert({
    where: { studentId_date: { studentId, date } },
    update: { status, teacherId: scope.id, classId, note: null },
    create: { studentId, classId, date, status, teacherId: scope.id },
  });
  await audit(scope, "MARK_ATTENDANCE", `One-click ${status} for ${student.name}`);
  refresh();
}

/** The whole class in one click — perfect for a busy morning register. */
export async function markAllAttendance(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, TEACHING_ROLES);
  const classId = text(formData, "classId");
  const date = dateOnly(text(formData, "date"));
  const status = parseAttendance(text(formData, "status"));
  await teachingContext(scope, classId);

  const students = await prisma.user.findMany({
    where: {
      role: Role.STUDENT,
      classId,
      ...(scope.schoolId ? { schoolId: scope.schoolId } : {}),
    },
    select: { id: true },
  });
  for (const student of students) {
    await prisma.attendance.upsert({
      where: { studentId_date: { studentId: student.id, date } },
      update: { status, teacherId: scope.id, classId },
      create: { studentId: student.id, classId, date, status, teacherId: scope.id },
    });
  }
  await audit(scope, "MARK_ALL_ATTENDANCE", `Marked ${students.length} learners ${status} in ${classId}`);
  refresh();
}

export async function createAssignment(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, TEACHING_ROLES);
  const title = z.string().min(3).parse(text(formData, "title"));
  const description = text(formData, "description") || null;
  const classId = text(formData, "classId");
  const subjectId = text(formData, "subjectId");
  const dueDate = dateOnly(text(formData, "dueDate"));
  const schoolClass = await teachingContext(scope, classId);
  await prisma.assignment.create({
    data: { title, description, classId, subjectId, dueDate, schoolId: schoolClass.schoolId, teacherId: scope.id },
  });
  await audit(scope, "CREATE_ASSIGNMENT", `Created assignment ${title}`);
  refresh();
}

export async function gradeSubmission(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, TEACHING_ROLES);
  const id = text(formData, "id");
  const grade = z.number().min(0).max(100).parse(number(text(formData, "grade"), -1));
  const submission = await prisma.submission.findUnique({
    where: { id },
    include: { assignment: { include: { class: true } } },
  });
  if (!submission) throw new Error("Submission not found.");
  await teachingContext(scope, submission.assignment.classId);
  await prisma.submission.update({ where: { id }, data: { grade } });
  await audit(scope, "GRADE_SUBMISSION", `Graded submission ${id}: ${grade}`);
  refresh();
}

export async function submitAssignment(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.STUDENT]);
  const assignmentId = text(formData, "assignmentId");
  const content = z.string().min(3).parse(text(formData, "content"));
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: { class: { select: { schoolId: true } } },
  });
  if (!assignment || assignment.classId !== scope.classId)
    throw new Error("That assignment is not for your class.");
  assertSchoolScope(scope, assignment.class.schoolId);
  await prisma.submission.upsert({
    where: { assignmentId_studentId: { assignmentId, studentId: scope.id } },
    update: { content, submittedAt: new Date(), grade: null },
    create: { assignmentId, studentId: scope.id, content },
  });
  await audit(scope, "SUBMIT_ASSIGNMENT", `Submitted ${assignment.title}`);
  refresh();
}

/* ------------------------------------------------------------------ */
/* Public website: School Admin content editor                          */
/* ------------------------------------------------------------------ */

/** No-code editor for the school's automatically generated public site. */
export async function updateSchoolSite(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SCHOOL_ADMIN]);
  const site = await ownSchoolSite(scope);

  const slugInput = slugify(text(formData, "slug"));
  let slug = site.slug;
  if (slugInput && slugInput !== site.slug) {
    const clash = await prisma.siteContent.findUnique({
      where: { slug: slugInput },
      select: { id: true },
    });
    if (clash && clash.id !== site.id) throw new Error("That website address is already taken.");
    slug = slugInput;
  }

  const primaryColor = text(formData, "primaryColor") || DEFAULT_PRIMARY;
  const accentColor = text(formData, "accentColor") || DEFAULT_ACCENT;
  if (!isHexColor(primaryColor) || !isHexColor(accentColor))
    throw new Error("Choose valid website colours.");

  const logo = await saveSiteImage(formData.get("logo"), "Logo");
  const heroPhoto = await saveSiteImage(formData.get("heroPhoto"), "Hero photo");
  const headteacherPhoto = await saveSiteImage(formData.get("headteacherPhoto"), "Headteacher photo");

  await prisma.siteContent.update({
    where: { id: site.id },
    data: {
      slug,
      primaryColor,
      accentColor,
      tagline: bounded(text(formData, "tagline"), 120),
      about: bounded(text(formData, "about"), 4000),
      headteacherName: bounded(text(formData, "headteacherName"), 120),
      headteacherMessage: bounded(text(formData, "headteacherMessage"), 4000),
      contactEmail: bounded(text(formData, "contactEmail"), 160),
      contactPhone: bounded(text(formData, "contactPhone"), 40),
      address: bounded(text(formData, "address"), 240),
      ...(logo ? { logo } : {}),
      ...(heroPhoto ? { heroPhoto } : {}),
      ...(headteacherPhoto ? { headteacherPhoto } : {}),
    },
  });
  await audit(scope, "UPDATE_SCHOOL_SITE", `Updated public site /s/${slug}`);
  refresh();
}

/** Uploads one or more gallery photos to the school's public site. */
export async function uploadGalleryPhotos(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SCHOOL_ADMIN]);
  const site = await ownSchoolSite(scope);
  const files = formData.getAll("photos").slice(0, 12);
  let count = 0;
  for (const file of files) {
    const url = await saveSiteImage(file, "Gallery photo");
    if (!url) continue;
    await prisma.sitePhoto.create({ data: { siteId: site.id, url } });
    count++;
  }
  if (!count) throw new Error("Choose at least one image to upload.");
  await audit(scope, "UPLOAD_GALLERY", `Added ${count} photo(s) to the public gallery`);
  refresh();
}

export async function deleteGalleryPhoto(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SCHOOL_ADMIN]);
  const photo = await prisma.sitePhoto.findUnique({
    where: { id: text(formData, "id") },
    include: { site: true },
  });
  if (!photo) throw new Error("Photo not found.");
  assertSchoolScope(scope, photo.site.schoolId);
  await prisma.sitePhoto.delete({ where: { id: photo.id } });
  await audit(scope, "DELETE_GALLERY_PHOTO", `Removed a photo from the public gallery`);
  refresh();
}

export async function createSiteNews(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SCHOOL_ADMIN]);
  const site = await ownSchoolSite(scope);
  const title = z.string().min(3).max(160).parse(text(formData, "title"));
  const body = z.string().min(5).max(4000).parse(text(formData, "body"));
  const emoji = z.string().max(8).parse(text(formData, "emoji") || "📰");
  const image = await saveSiteImage(formData.get("image"), "News image");
  await prisma.siteNews.create({
    data: { siteId: site.id, title, body, emoji, image },
  });
  await audit(scope, "POST_SITE_NEWS", `Published news: ${title}`);
  refresh();
}

export async function deleteSiteNews(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SCHOOL_ADMIN]);
  const news = await prisma.siteNews.findUnique({
    where: { id: text(formData, "id") },
    include: { site: true },
  });
  if (!news) throw new Error("News post not found.");
  assertSchoolScope(scope, news.site.schoolId);
  await prisma.siteNews.delete({ where: { id: news.id } });
  await audit(scope, "DELETE_SITE_NEWS", `Removed news: ${news.title}`);
  refresh();
}

/* ------------------------------------------------------------------ */
/* Learning resources and announcements                                */
/* ------------------------------------------------------------------ */

export async function createResource(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, TEACHING_ROLES);
  const title = z.string().min(2).parse(text(formData, "title"));
  const url = safeLink(text(formData, "url"));
  const description = text(formData, "description") || null;
  const emoji = text(formData, "emoji") || "📚";
  const classId = text(formData, "classId") || null;

  let schoolId = scope.schoolId ?? null;
  if (classId) {
    const schoolClass = await teachingContext(scope, classId);
    schoolId = schoolClass.schoolId;
  } else if (scope.role !== Role.SUPER_ADMIN && !schoolId) {
    throw new Error("Choose a class for this resource.");
  }

  await prisma.resource.create({
    data: { title, url, description, emoji, classId, schoolId, uploadedById: scope.id },
  });
  await audit(scope, "CREATE_RESOURCE", `Added resource ${title}`);
  refresh();
}

/* ------------------------------------------------------------------ */
/* Developer Resource Hub: publish to every school at once              */
/* ------------------------------------------------------------------ */

/**
 * The Developer's one-stop uploader. Everything created here has no schoolId
 * or classId, so every school in the country can see it immediately.
 */
export async function createDeveloperResource(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SUPER_ADMIN]);

  const kind = parseResourceKind(text(formData, "kind"));
  if (kind === ResourceKind.QUIZ) throw new Error("Use the quiz builder to create a quiz.");

  const title = z.string().min(3).max(160).parse(text(formData, "title"));
  const description = bounded(text(formData, "description"), 4000);
  const band = parseClassBand(text(formData, "band"));
  const subjectId = await validSubjectId(text(formData, "subjectId"));
  const emoji = z
    .string()
    .max(8)
    .parse(text(formData, "emoji") || RESOURCE_KIND_META[kind].emoji);

  const urlInput = text(formData, "url");
  let url: string | null = null;
  let saved: SavedResourceFile | null = null;

  if (kind === ResourceKind.LINK) {
    if (!urlInput) throw new Error("Paste a link for this resource.");
    url = safeLink(urlInput);
  } else {
    saved = await saveDeveloperFile(formData.get("file"), kind);
    if (saved) {
      url = saved.url;
    } else if (urlInput) {
      url = safeLink(urlInput);
    } else {
      throw new Error("Choose a file to upload, or paste a link.");
    }
  }

  const resource = await prisma.resource.create({
    data: {
      title,
      description,
      emoji,
      kind,
      band,
      subjectId,
      url,
      fileName: saved?.fileName ?? null,
      mimeType: saved?.mimeType ?? null,
      sizeBytes: saved?.sizeBytes ?? null,
      schoolId: null,
      classId: null,
      uploadedById: scope.id,
    },
  });

  await audit(
    scope,
    "CREATE_DEVELOPER_RESOURCE",
    `Published ${kind.toLowerCase()} resource "${resource.title}" to all schools`
  );
  refresh();
}

/** A quiz is one Resource plus its multiple-choice questions. */
export async function createDeveloperQuiz(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SUPER_ADMIN]);

  const title = z.string().min(3).max(160).parse(text(formData, "title"));
  const description = bounded(text(formData, "description"), 4000);
  const band = parseClassBand(text(formData, "band"));
  const subjectId = await validSubjectId(text(formData, "subjectId"));
  const emoji = z.string().max(8).parse(text(formData, "emoji") || "🧠");

  const prompts = formData.getAll("question").map((value) => String(value).trim());
  const optionA = formData.getAll("optionA").map((value) => String(value).trim());
  const optionB = formData.getAll("optionB").map((value) => String(value).trim());
  const optionC = formData.getAll("optionC").map((value) => String(value).trim());
  const optionD = formData.getAll("optionD").map((value) => String(value).trim());
  const answers = formData.getAll("answer").map((value) => Number(value));

  if (prompts.length === 0) throw new Error("Add at least one quiz question.");
  if (prompts.length > 20) throw new Error("A quiz can have at most 20 questions.");
  if (![optionA, optionB, optionC, optionD, answers].every((list) => list.length === prompts.length)) {
    throw new Error("Every question needs four options and a correct answer.");
  }

  const questions = prompts.map((prompt, index) => {
    const options = [optionA[index], optionB[index], optionC[index], optionD[index]];
    if (prompt.length < 3) throw new Error(`Question ${index + 1} is too short.`);
    if (options.some((option) => option.length === 0)) {
      throw new Error(`Question ${index + 1} needs all four options filled in.`);
    }
    const answerIndex = answers[index];
    if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 3) {
      throw new Error(`Choose the correct answer for question ${index + 1}.`);
    }
    return { prompt: prompt.slice(0, 500), options, answerIndex, position: index };
  });

  const quiz = await prisma.resource.create({
    data: {
      title,
      description,
      emoji,
      kind: ResourceKind.QUIZ,
      band,
      subjectId,
      url: null,
      schoolId: null,
      classId: null,
      uploadedById: scope.id,
      quizQuestions: { create: questions },
    },
  });

  await audit(
    scope,
    "CREATE_DEVELOPER_QUIZ",
    `Published quiz "${quiz.title}" with ${questions.length} questions to all schools`
  );
  refresh();
}

export async function deleteDeveloperResource(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SUPER_ADMIN]);
  // Only national (developer-published) rows can be removed from this hub.
  const resource = await prisma.resource.findFirst({
    where: { id: text(formData, "id"), schoolId: null, classId: null },
    select: { id: true, title: true, url: true },
  });
  if (!resource) throw new Error("Resource not found in the Developer Hub.");
  await prisma.resource.delete({ where: { id: resource.id } });
  await removeDeveloperFile(resource.url);
  await audit(scope, "DELETE_DEVELOPER_RESOURCE", `Removed resource: ${resource.title}`);
  refresh();
}

/** Tenancy check for likes and comments; unrelated schools cannot interact. */
async function resourceForViewer(scope: Scope, resourceId: string) {
  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
    select: { id: true, published: true, schoolId: true, classId: true },
  });
  if (!resource || !resource.published) throw new Error("That resource is not available.");
  if (scope.role === Role.SUPER_ADMIN) return resource;

  const schoolIds = new Set<string>();
  const classIds = new Set<string>();
  if (scope.schoolId) schoolIds.add(scope.schoolId);
  if (scope.classId) classIds.add(scope.classId);
  scope.classIds.forEach((id) => classIds.add(id));

  if (scope.role === Role.PARENT && scope.childIds.length) {
    const children = await prisma.user.findMany({
      where: { id: { in: scope.childIds } },
      select: { schoolId: true, classId: true },
    });
    for (const child of children) {
      if (child.schoolId) schoolIds.add(child.schoolId);
      if (child.classId) classIds.add(child.classId);
    }
  }

  if (resource.schoolId && !schoolIds.has(resource.schoolId)) {
    throw new Error("🚫 That resource belongs to a different school.");
  }
  if (resource.classId && !classIds.has(resource.classId)) {
    throw new Error("🚫 That resource belongs to a different class.");
  }
  return resource;
}

/** One heart per learner per resource; tapping again removes it. */
export async function toggleResourceLike(formData: FormData) {
  const scope = await begin();
  const resourceId = text(formData, "id");
  await resourceForViewer(scope, resourceId);

  const existing = await prisma.resourceLike.findUnique({
    where: { resourceId_userId: { resourceId, userId: scope.id } },
    select: { id: true },
  });
  if (existing) {
    await prisma.resourceLike.delete({ where: { id: existing.id } });
  } else {
    await prisma.resourceLike.create({ data: { resourceId, userId: scope.id } });
  }
  revalidatePath("/learning/resources");
}

/** A short, friendly comment from a learner, parent, teacher or developer. */
export async function addResourceComment(formData: FormData) {
  const scope = await begin();
  const resourceId = text(formData, "id");
  const body = z.string().min(2).max(1000).parse(text(formData, "body"));
  await resourceForViewer(scope, resourceId);
  await prisma.resourceComment.create({
    data: { resourceId, userId: scope.id, body },
  });
  revalidatePath("/learning/resources");
}

export async function createAnnouncement(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, TEACHING_ROLES);
  const title = z.string().min(3).parse(text(formData, "title"));
  const body = z.string().min(5).parse(text(formData, "body"));
  const emoji = text(formData, "emoji") || "📣";
  const geo = inheritedScope(scope);

  if (scope.role === Role.SUPER_ADMIN) {
    geo.regionId = text(formData, "regionId") || null;
    geo.districtId = text(formData, "districtId") || null;
    geo.circuitId = text(formData, "circuitId") || null;
    geo.schoolId = text(formData, "schoolId") || null;
  }
  assertInScope(scope, geo);

  await prisma.announcement.create({
    data: {
      title,
      body,
      emoji,
      authorId: scope.id,
      regionId: geo.regionId,
      districtId: geo.districtId,
      circuitId: geo.circuitId,
      schoolId: geo.schoolId,
    },
  });
  await audit(scope, "CREATE_ANNOUNCEMENT", `Posted ${title}`);
  refresh();
}

export async function deleteAnnouncement(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, TEACHING_ROLES);
  const announcement = await prisma.announcement.findUnique({ where: { id: text(formData, "id") } });
  if (!announcement) throw new Error("Announcement not found.");
  assertInScope(scope, announcement);
  if (announcement.authorId !== scope.id && !(ADMIN_ROLES as Role[]).includes(scope.role))
    throw new Error("You can only remove your own announcement.");
  await prisma.announcement.delete({ where: { id: announcement.id } });
  await audit(scope, "DELETE_ANNOUNCEMENT", `Removed ${announcement.title}`);
  refresh();
}

/* ------------------------------------------------------------------ */
/* The invite chain: Region → District → Circuit → School → Teacher     */
/* ------------------------------------------------------------------ */

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Friendly, unambiguous tokens: ABC123 — no 0/O or 1/I confusion. */
function newInviteToken(): string {
  let value = "";
  for (let i = 0; i < 6; i++) value += INVITE_ALPHABET[randomInt(INVITE_ALPHABET.length)];
  return value;
}

async function uniqueInviteToken(): Promise<string> {
  for (let attempt = 0; attempt < 12; attempt++) {
    const token = newInviteToken();
    const exists = await prisma.invite.findUnique({ where: { token }, select: { id: true } });
    if (!exists) return token;
  }
  throw new Error("Could not create a unique invite token. Please try again.");
}

async function validGeoChain(geo: GeoTarget): Promise<boolean> {
  if (geo.districtId) {
    const district = await prisma.district.findUnique({ where: { id: geo.districtId } });
    if (!district || (geo.regionId && district.regionId !== geo.regionId)) return false;
  }
  if (geo.circuitId) {
    const circuit = await prisma.circuit.findUnique({ where: { id: geo.circuitId } });
    if (!circuit || (geo.districtId && circuit.districtId !== geo.districtId)) return false;
  }
  if (geo.schoolId) {
    const school = await prisma.school.findUnique({ where: { id: geo.schoolId } });
    if (!school || (geo.circuitId && school.circuitId !== geo.circuitId)) return false;
  }
  return true;
}

/**
 * Creates a 7-day invite for exactly one role below the actor. The invitee
 * inherits the selected area (and therefore can only invite further down it).
 */
export async function createInvite(formData: FormData): Promise<InviteResult> {
  const scope = await begin();
  try {
    const role = NEXT_INVITE_ROLE[scope.role];
    if (!role) return { ok: false, error: "Your role is the end of the invite chain." };

    const emailRaw = text(formData, "email").trim().toLowerCase();
    const email = emailRaw ? z.email().parse(emailRaw) : null;
    const message = text(formData, "message") || null;
    const geo: GeoTarget = inheritedScope(scope);

    // Each inviter hands over one area from their own chain.
    if (role === Role.REGION_ADMIN) {
      geo.regionId = text(formData, "regionId") || null;
      geo.districtId = null;
      geo.circuitId = null;
      geo.schoolId = null;
      if (!geo.regionId) return { ok: false, error: "Choose the region you are inviting someone to run." };
    } else if (role === Role.DISTRICT_ADMIN) {
      geo.districtId = text(formData, "districtId") || null;
      geo.circuitId = null;
      geo.schoolId = null;
      if (!geo.districtId) return { ok: false, error: "Choose the district to hand over." };
    } else if (role === Role.CIRCUIT_ADMIN) {
      geo.circuitId = text(formData, "circuitId") || null;
      geo.schoolId = null;
      if (!geo.circuitId) return { ok: false, error: "Choose the circuit to hand over." };
    } else if (role === Role.SCHOOL_ADMIN) {
      geo.schoolId = text(formData, "schoolId") || null;
      if (!geo.schoolId) return { ok: false, error: "Choose the school to hand over." };
    }

    assertInScope(scope, geo);
    if (!(await validGeoChain(geo)))
      return { ok: false, error: "That area is not a valid branch of your chain." };

    const classIds =
      role === Role.TEACHER ? [...new Set(textList(formData, "classIds"))] : [];
    for (const classId of classIds) {
      const schoolClass = await prisma.schoolClass.findUnique({ where: { id: classId } });
      if (!schoolClass || (geo.schoolId && schoolClass.schoolId !== geo.schoolId))
        return { ok: false, error: "A chosen class is outside this school." };
    }

    const token = await uniqueInviteToken();
    const expiresAt = new Date(Date.now() + INVITE_DAYS * 86_400_000);

    await prisma.invite.create({
      data: {
        token,
        role,
        email,
        message,
        regionId: geo.regionId,
        districtId: geo.districtId,
        circuitId: geo.circuitId,
        schoolId: geo.schoolId,
        classIds,
        inviterId: scope.id,
        status: InviteStatus.PENDING,
        expiresAt,
      },
    });

    await audit(scope, "CREATE_INVITE", `Invited ${role.toLowerCase()} with link ${token}`);
    refresh();
    return { ok: true, token, url: inviteUrl(role, token), email };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not create the invite.",
    };
  }
}

/** Only the inviter (or a developer) may switch a link off. */
export async function deactivateInvite(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, ADMIN_ROLES);
  const invite = await prisma.invite.findUnique({ where: { id: text(formData, "id") } });
  if (!invite) throw new Error("Invite not found.");
  if (invite.inviterId !== scope.id && scope.role !== Role.SUPER_ADMIN)
    throw new Error("You can only deactivate invites you created.");
  assertInScope(scope, invite);
  await prisma.invite.update({
    where: { id: invite.id },
    data: { status: InviteStatus.DEACTIVATED },
  });
  await audit(scope, "DEACTIVATE_INVITE", `Deactivated invite ${invite.token}`);
  refresh();
}

/**
 * Public registration. The token is the proof of authority: the new account
 * gets the invite's role and area automatically, and the invite is marked
 * Accepted so the family tree can connect inviter → invitee.
 */
export async function acceptInvite(formData: FormData): Promise<JoinResult> {
  try {
    const token = text(formData, "token").toUpperCase();
    const slug = text(formData, "slug");
    const name = z.string().min(2).parse(text(formData, "name"));
    const email = z.email().parse(text(formData, "email").toLowerCase());
    const password = z.string().min(8).parse(text(formData, "password"));

    const invite = await prisma.invite.findUnique({ where: { token } });
    if (!invite) return { ok: false, error: "That invite link does not exist." };
    if (ROLE_FROM_SLUG[slug] !== invite.role)
      return { ok: false, error: "This link was created for a different role." };

    const status = effectiveStatus(invite.status, invite.expiresAt);
    if (status === "DEACTIVATED") return { ok: false, error: "This invite was deactivated by its creator." };
    if (status === "EXPIRED") return { ok: false, error: "This invite expired after 7 days. Ask for a new link." };
    if (status === "ACCEPTED") return { ok: false, error: "This invite has already been accepted." };
    if (invite.email && invite.email.toLowerCase() !== email)
      return { ok: false, error: `This invite is reserved for ${invite.email}.` };
    if (await prisma.user.findUnique({ where: { email } }))
      return { ok: false, error: "An account with that email already exists. Please log in instead." };

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: invite.role,
        emoji: invite.role === Role.TEACHER ? "👩‍🏫" : "🧑‍💼",
        regionId: invite.regionId,
        districtId: invite.districtId,
        circuitId: invite.circuitId,
        schoolId: invite.schoolId,
      },
    });

    if (invite.role === Role.TEACHER) {
      await prisma.teacher.create({ data: { userId: user.id } });
      for (const classId of invite.classIds) {
        await prisma.teacherClass.create({ data: { teacherId: user.id, classId } });
      }
    }

    await prisma.invite.update({
      where: { id: invite.id },
      data: { status: InviteStatus.ACCEPTED, inviteeId: user.id, acceptedAt: new Date() },
    });
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        action: "ACCEPT_INVITE",
        summary: `${user.name} joined as ${invite.role} via invite ${token}`,
      },
    });

    refresh();
    return { ok: true, email };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not complete registration.",
    };
  }
}

/* ------------------------------------------------------------------ */
/* PROMPT 6: the Jokpe EduTrk arcade                                      */
/* ------------------------------------------------------------------ */

function refreshGames() {
  for (const route of [
    "/dashboard",
    "/profile",
    "/learning/games",
    "/learning/games/daily",
    "/learning/games/memory",
    "/learning/games/spelling",
    "/learning/games/science",
  ]) {
    revalidatePath(route);
  }
}

async function ensureGameProfile(userId: string) {
  const existing = await prisma.gameProfile.findUnique({ where: { userId } });
  if (existing) return existing;
  return prisma.gameProfile.create({ data: { userId } });
}

/**
 * Called once when a round ends. The browser sends only what happened; this
 * action recomputes XP from the shared rules, so a forged score is capped.
 */
export async function submitGamePlay(formData: FormData): Promise<GameReward> {
  const scope = await begin();

  const gameValue = text(formData, "game");
  if (!isGameType(gameValue)) throw new Error("Choose a valid game.");
  const game = gameValue as GameType;

  const result = calculateGameResult(gameValue, {
    correct: number(text(formData, "correct")),
    total: number(text(formData, "total")),
    moves: number(text(formData, "moves")),
  });
  if (result.total !== GAME_LIMITS[gameValue].total) {
    throw new Error("Finish a full round to earn XP.");
  }

  const today = dayKey();
  if (game === GameType.DAILY_QUIZ) {
    const alreadyPlayed = await prisma.gamePlay.findFirst({
      where: { userId: scope.id, game, dayKey: today },
      select: { id: true },
    });
    if (alreadyPlayed) {
      throw new Error("You already played today's Daily Quiz. Come back tomorrow for a new one!");
    }
  }

  const profile = await ensureGameProfile(scope.id);
  const perfect = result.correct >= result.total;
  const streak = nextStreak(profile.lastPlayedAt, profile.streak);
  const totalXp = profile.xp + result.xp;

  await prisma.gamePlay.create({
    data: {
      userId: scope.id,
      game,
      points: result.xp,
      correct: result.correct,
      total: result.total,
      moves: result.moves,
      perfect,
      dayKey: game === GameType.DAILY_QUIZ ? today : null,
    },
  });

  const perfectGames = await prisma.gamePlay.count({
    where: { userId: scope.id, perfect: true },
  });

  const stats: GameStats = {
    xp: totalXp,
    streak,
    plays: profile.plays + 1,
    perfectGames,
    dailyPerfect: game === GameType.DAILY_QUIZ && perfect,
    memoryPerfect: game === GameType.MEMORY_MATHS && perfect,
    spellingPerfect: game === GameType.SPELLING_BEE && perfect,
    sciencePerfect: game === GameType.SCIENCE_TRIVIA && perfect,
  };

  const newBadges = badgeIdsFor(stats).filter((badge) => !profile.badges.includes(badge));
  const allBadges = [...profile.badges, ...newBadges];
  const newAvatars = AVATARS.filter(
    (avatar) => avatar.xp > profile.xp && avatar.xp <= totalXp
  ).map((avatar) => avatar.emoji);

  await prisma.gameProfile.update({
    where: { userId: scope.id },
    data: {
      xp: totalXp,
      streak,
      badges: { set: allBadges },
      plays: { increment: 1 },
      lastPlayedAt: new Date(),
    },
  });

  if (newBadges.length > 0) {
    await audit(
      scope,
      "EARN_GAME_BADGE",
      `Earned ${newBadges.length} new game badge${newBadges.length === 1 ? "" : "s"}`
    );
  }

  refreshGames();
  return {
    ok: true,
    xp: result.xp,
    totalXp,
    streak,
    newBadges,
    newAvatars,
    level: levelFor(totalXp).current.level,
  };
}

/** Learners choose any avatar they have already unlocked with XP. */
export async function setGameAvatar(formData: FormData) {
  const scope = await begin();
  const avatar = text(formData, "avatar");
  if (!isAvatar(avatar)) throw new Error("Choose a valid avatar.");

  const chosen = AVATARS.find((item) => item.emoji === avatar);
  if (!chosen) throw new Error("Choose a valid avatar.");

  const profile = await ensureGameProfile(scope.id);
  if (profile.xp < chosen.xp) {
    throw new Error(`Keep playing to unlock ${chosen.label} at ${chosen.xp} XP.`);
  }

  await prisma.gameProfile.update({
    where: { userId: scope.id },
    data: { avatar: chosen.emoji },
  });
  refreshGames();
  return { ok: true, avatar: chosen.emoji };
}
