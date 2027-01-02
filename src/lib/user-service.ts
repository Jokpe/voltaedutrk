import bcrypt from "bcryptjs";
import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { passwordSchema } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import {
  assertInScope, assertSchoolScope, type GeoTarget, type Scope,
} from "@/lib/scope";
import { admissionPrefix, makeAdmissionNumber } from "@/lib/transfers";

/**
 * Account-creation rules live here, outside the Server Action layer, so the
 * normal People form and the CSV importer cannot drift apart.
 */

const SCHOOL_BOUND: Role[] = [Role.SCHOOL_ADMIN, Role.TEACHER, Role.STUDENT, Role.PARENT];

export function assertManagedSchool(scope: Scope, schoolId: string | null | undefined): void {
  if (SCHOOL_BOUND.includes(scope.role)) assertSchoolScope(scope, schoolId);
}

/** Validate a chosen area against the live GES tree and fill in its parent ids. */
export async function resolveGeoPlacement(
  input: GeoTarget,
  db: Prisma.TransactionClient = prisma
): Promise<GeoTarget> {
  let regionId = input.regionId ?? null;
  let districtId = input.districtId ?? null;
  let circuitId = input.circuitId ?? null;
  const schoolId = input.schoolId ?? null;

  if (schoolId) {
    const school = await db.school.findUnique({
      where: { id: schoolId },
      select: {
        circuitId: true,
        circuit: { select: { districtId: true, district: { select: { regionId: true } } } },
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
    const circuit = await db.circuit.findUnique({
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
    const district = await db.district.findUnique({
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
export function trimGeoForRole(role: Role, geo: GeoTarget): GeoTarget {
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
export function assertRolePlacement(role: Role, geo: GeoTarget): void {
  if (role === Role.REGION_ADMIN && !geo.regionId)
    throw new Error("Choose the region this person will manage.");
  if (role === Role.DISTRICT_ADMIN && !geo.districtId)
    throw new Error("Choose the district this person will manage.");
  if (role === Role.CIRCUIT_ADMIN && !geo.circuitId)
    throw new Error("Choose the circuit this person will manage.");
  if (SCHOOL_BOUND.includes(role) && !geo.schoolId)
    throw new Error("Choose the school this person belongs to.");
}

/** Atomic per-school/year counter used for a fresh, school-scoped student ID. */
export async function issueAdmissionNumber(
  tx: Prisma.TransactionClient,
  schoolId: string,
  year: number
) {
  const school = await tx.school.findUnique({
    where: { id: schoolId },
    select: { name: true, code: true },
  });
  if (!school) throw new Error("School not found.");
  const sequence = await tx.schoolSequence.upsert({
    where: { schoolId_year: { schoolId, year } },
    update: { value: { increment: 1 } },
    create: { schoolId, year, prefix: admissionPrefix(school.code), value: 1 },
  });
  return {
    admissionNumber: makeAdmissionNumber(sequence.prefix, year, sequence.value),
    schoolName: school.name,
  };
}

export type CreateUserInput = {
  role: Role;
  name: string;
  email: string;
  password: string;
  emoji?: string | null;
  phone?: string | null;
  regionId?: string | null;
  districtId?: string | null;
  circuitId?: string | null;
  schoolId?: string | null;
  classId?: string | null;
  classIds?: string[];
  childIds?: string[];
};

function bounded(value: string | null | undefined, max: number): string | null {
  const clean = (value ?? "").trim();
  return clean ? z.string().max(max).parse(clean) : null;
}

export type PreparedUser = {
  scope: Scope;
  role: Role;
  name: string;
  email: string;
  password: string;
  emoji: string;
  phone: string | null;
  placement: GeoTarget;
  classId: string | null;
  classIds: string[];
  childIds: string[];
};

/** Validate and resolve everything a new account needs, without writing yet. */
export async function prepareUserAccount(
  scope: Scope,
  input: CreateUserInput,
  db: Prisma.TransactionClient = prisma
): Promise<PreparedUser> {
  const name = z.string().min(2).max(80).parse(input.name.trim());
  const email = z.email().max(254).parse(input.email.trim().toLowerCase());
  const password = passwordSchema.parse(input.password);
  const emoji = bounded(input.emoji, 8) ?? "🙂";
  const phone = bounded(input.phone, 30);

  if (await db.user.findUnique({ where: { email }, select: { id: true } }))
    throw new Error("That email address is already registered.");

  const geo = await resolveGeoPlacement({
    regionId: input.regionId ?? null,
    districtId: input.districtId ?? null,
    circuitId: input.circuitId ?? null,
    schoolId: input.schoolId ?? null,
  }, db);
  assertInScope(scope, geo);
  assertManagedSchool(scope, geo.schoolId);
  assertRolePlacement(input.role, geo);
  const placement = trimGeoForRole(input.role, geo);

  const classId = input.classId || null;
  const classIds = input.role === Role.TEACHER
    ? [...new Set([classId, ...(input.classIds ?? [])])].filter(Boolean) as string[]
    : [];
  for (const id of [...classIds, classId].filter(Boolean) as string[]) {
    const schoolClass = await db.schoolClass.findUnique({ where: { id } });
    if (!schoolClass || (placement.schoolId && schoolClass.schoolId !== placement.schoolId))
      throw new Error("A chosen class is outside this school.");
  }
  if (input.role === Role.STUDENT && !classId)
    throw new Error("Please choose a class for the learner.");

  return {
    scope,
    role: input.role,
    name,
    email,
    password,
    emoji,
    phone,
    placement,
    classId,
    classIds,
    childIds: input.childIds ?? [],
  };
}

/** Writes one already-validated account inside an existing transaction. */
async function createPreparedUser(tx: Prisma.TransactionClient, prepared: PreparedUser): Promise<string> {
  const { scope, role, name, email, emoji, phone, placement, classId, classIds, childIds } = prepared;
  const passwordHash = await bcrypt.hash(prepared.password, 12);

  const user = await tx.user.create({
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
    const profile = await tx.student.create({ data: { userId: user.id } });
    const year = new Date().getUTCFullYear();
    await tx.enrollment.create({ data: { studentId: profile.id, classId, year, active: true } });
    const admission = await issueAdmissionNumber(tx, placement.schoolId!, year);
    await tx.schoolRegistration.create({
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
    await tx.teacher.create({ data: { userId: user.id } });
    for (const id of classIds)
      await tx.teacherClass.create({ data: { teacherId: user.id, classId: id } });
  }
  if (role === Role.PARENT) {
    for (const childId of childIds) {
      const child = await tx.user.findUnique({ where: { id: childId } });
      if (!child || child.role !== Role.STUDENT) throw new Error("Invalid child selected.");
      assertInScope(scope, { schoolId: child.schoolId });
      assertManagedSchool(scope, child.schoolId);
      await tx.parentStudent.create({ data: { parentId: user.id, studentId: childId } });
    }
  }

  await tx.auditLog.create({
    data: {
      actorId: scope.id,
      actorName: scope.name,
      action: "CREATE_USER",
      summary: `Created ${role.toLowerCase()} ${name}`,
    },
  });
  return user.id;
}

/** One account is one unit of work. */
export async function createUserAccount(scope: Scope, input: CreateUserInput): Promise<string> {
  const prepared = await prepareUserAccount(scope, input);
  return prisma.$transaction((tx) => createPreparedUser(tx, prepared), {
    maxWait: 10_000,
    timeout: 60_000,
  });
}

/** All CSV rows commit together or none do. */
export async function createUserAccounts(scope: Scope, inputs: CreateUserInput[]): Promise<string[]> {
  const prepared = await Promise.all(inputs.map((input) => prepareUserAccount(scope, input)));
  return prisma.$transaction(
    async (tx) => {
      const ids: string[] = [];
      for (const item of prepared) ids.push(await createPreparedUser(tx, item));
      return ids;
    },
    { maxWait: 10_000, timeout: 120_000 }
  );
}
