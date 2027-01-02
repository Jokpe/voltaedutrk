/**
 * Idempotent Ghana location bootstrap for student self-registration.
 *
 * The registration form needs real Region, District, Circuit, School and Class
 * rows so the selected IDs can be saved on the Student user. This module
 * ensures the GES location tree exists on demand:
 *   - 16 regions and 261 districts (clean display names, no GPS initials)
 *   - `Circuit 1`-`Circuit 5` per district
 *   - `Jokpe School Complex1`-`Jokpe School Complex5` per circuit
 *   - the 14 standard class levels per school (created on demand)
 *
 * Safe to call from concurrent requests and CLI scripts: every generated row
 * has a deterministic unique `code`, and all inserts use `skipDuplicates`.
 * Display names stay clean (no GhanaPostGPS initials); codes are internal only.
 */

import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { GHANA_REGIONS } from "@/lib/ghana-locations";
import { CLASS_LEVELS } from "@/lib/school";

export const CIRCUITS_PER_DISTRICT = 5;
export const SCHOOLS_PER_CIRCUIT = 5;

/** Collision-resistant internal identifier (never shown to users). */
export function locationCode(prefix: string, parts: readonly string[], n: number): string {
  const fingerprint = createHash("sha256")
    .update(`${prefix}|${parts.join("|")}|${n}`)
    .digest("hex")
    .slice(0, 10)
    .toUpperCase();
  const clean = parts.join("-").toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 14) || "X";
  return `${prefix}-${clean}-${fingerprint}-${n}`;
}

/** `Circuit 1` ... `Circuit 5` - no initials. */
export function circuitNames(): string[] {
  return Array.from({ length: CIRCUITS_PER_DISTRICT }, (_, index) => `Circuit ${index + 1}`);
}

/** `Jokpe School Complex1` ... `Jokpe School Complex5`. */
export function schoolNames(): string[] {
  return Array.from({ length: SCHOOLS_PER_CIRCUIT }, (_, index) => `Jokpe School Complex${index + 1}`);
}

/** The standard Ghana basic-to-SHS class ladder for every complex school. */
export const COMPLEX_CLASSES = CLASS_LEVELS.map((level) => ({ name: level, level }));

/** Loose comparison so legacy names like "VOL-Ho Municipal" match "Ho". */
export function normalizeLocationName(value: string): string {
  return value
    .trim()
    .replace(/^[A-Z]{2,4}-/, "")
    .toLowerCase()
    .replace(/\b(region|municipal|metropolitan|district|assembly)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function ghanaLocationTotals() {
  const districts = GHANA_REGIONS.reduce((total, region) => total + region.districts.length, 0);
  const circuits = districts * CIRCUITS_PER_DISTRICT;
  return {
    regions: GHANA_REGIONS.length,
    districts,
    circuits,
    schools: circuits * SCHOOLS_PER_CIRCUIT,
  };
}

type RegionRow = { id: string; name: string; approved: boolean };
type DistrictRow = { id: string; name: string; regionId: string };

const CHUNK = 500;

async function createInChunks<T>(
  db: PrismaClient,
  rows: T[],
  insert: (chunk: T[]) => Promise<unknown>,
): Promise<void> {
  for (let offset = 0; offset < rows.length; offset += CHUNK) {
    await insert(rows.slice(offset, offset + CHUNK));
  }
}

/**
 * Remove extra numbered circuits (Circuit 6+) left over from the previous
 * 40-circuit layout, but only when they hold no people or school records.
 * Legacy demo circuits with custom names and demo users are never touched.
 */
async function pruneExtraCircuits(db: PrismaClient): Promise<void> {
  const candidates = await db.circuit.findMany({
    where: { name: { startsWith: "Circuit " } },
    select: {
      id: true,
      name: true,
      siteContent: { select: { id: true } },
      _count: { select: { users: true, announcements: true, invites: true } },
      schools: {
        select: {
          siteContent: { select: { id: true } },
          _count: {
            select: {
              users: true,
              subjects: true,
              assignments: true,
              resources: true,
              announcements: true,
              invites: true,
              timetable: true,
            },
          },
          classes: {
            select: {
              _count: {
                select: {
                  students: true,
                  teachers: true,
                  scores: true,
                  attendances: true,
                  assignments: true,
                  resources: true,
                  enrollments: true,
                  subjectLinks: true,
                  timetable: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const safeIds: string[] = [];
  for (const circuit of candidates) {
    const match = /^Circuit (\d+)$/.exec(circuit.name.trim());
    const number = match ? Number(match[1]) : NaN;
    if (!Number.isInteger(number) || number <= CIRCUITS_PER_DISTRICT) continue;
    if (circuit.siteContent) continue;
    if (circuit._count.users > 0 || circuit._count.announcements > 0 || circuit._count.invites > 0) continue;

    const hasSchoolActivity = circuit.schools.some((school) => {
      if (school.siteContent) return true;
      const c = school._count;
      if (c.users || c.subjects || c.assignments || c.resources || c.announcements || c.invites || c.timetable) {
        return true;
      }
      return school.classes.some((klass) =>
        Object.values(klass._count).some((count) => count > 0),
      );
    });
    if (!hasSchoolActivity) safeIds.push(circuit.id);
  }

  await createInChunks(db, safeIds, (chunk) =>
    db.circuit.deleteMany({ where: { id: { in: chunk } } }),
  );
}

async function seedLocations(db: PrismaClient): Promise<void> {
  const [existingRegions, existingDistricts, existingCircuits] = await Promise.all([
    db.region.findMany({ select: { id: true, name: true, approved: true } }),
    db.district.findMany({ select: { id: true, name: true, regionId: true } }),
    db.circuit.findMany({ select: { id: true, name: true, districtId: true } }),
  ]);

  const regionsByNormalized = new Map<string, RegionRow>();
  for (const region of existingRegions) {
    const key = normalizeLocationName(region.name);
    if (key && !regionsByNormalized.has(key)) regionsByNormalized.set(key, region);
  }

  const newRegionNames: string[] = [];
  const regionIdsByName = new Map<string, string>();

  for (const region of GHANA_REGIONS) {
    const key = normalizeLocationName(region.name);
    let row = regionsByNormalized.get(key);
    if (!row) {
      newRegionNames.push(region.name);
      row = { id: `pending:${region.name}`, name: region.name, approved: true };
      regionsByNormalized.set(key, row);
    } else if (!row.approved) {
      await db.region.update({ where: { id: row.id }, data: { approved: true } });
      row.approved = true;
    }
    regionIdsByName.set(region.name, row.id);
  }

  if (newRegionNames.length > 0) {
    await db.region.createMany({
      data: newRegionNames.map((name) => ({
        name,
        code: locationCode("REG", [name], 1),
        approved: true,
      })),
      skipDuplicates: true,
    });
    const createdRegions = await db.region.findMany({
      where: { name: { in: newRegionNames } },
      select: { id: true, name: true, approved: true },
    });
    for (const region of createdRegions) {
      regionIdsByName.set(region.name, region.id);
      regionsByNormalized.set(normalizeLocationName(region.name), region);
    }
  }

  // Match districts by normalized name within each canonical region so legacy
  // rows (e.g. "VOL-HO") are reused rather than duplicated.
  const districtsByRegion = new Map<string, Map<string, DistrictRow>>();
  for (const district of existingDistricts) {
    let map = districtsByRegion.get(district.regionId);
    if (!map) {
      map = new Map();
      districtsByRegion.set(district.regionId, map);
    }
    const key = normalizeLocationName(district.name);
    if (key && !map.has(key)) map.set(key, district);
  }

  const newDistricts: { name: string; code: string; regionId: string }[] = [];
  for (const region of GHANA_REGIONS) {
    const regionId = regionIdsByName.get(region.name);
    if (!regionId) continue;
    let map = districtsByRegion.get(regionId);
    if (!map) {
      map = new Map();
      districtsByRegion.set(regionId, map);
    }
    for (const name of region.districts) {
      const key = normalizeLocationName(name);
      if (map.has(key)) continue;
      map.set(key, { id: `pending:${regionId}:${name}`, name, regionId });
      newDistricts.push({
        name,
        code: locationCode("DST", [region.name, name], 1),
        regionId,
      });
    }
  }

  if (newDistricts.length > 0) {
    await createInChunks(db, newDistricts, (chunk) =>
      db.district.createMany({ data: chunk, skipDuplicates: true }),
    );
  }

  // Retire unused Circuit 6-40 rows from the old layout before ensuring the 5.
  await pruneExtraCircuits(db);

  // Reload districts once so every district (canonical or legacy) gets 5 circuits.
  const canonicalRegionIds = [...new Set(regionIdsByName.values())].filter(
    (id) => !id.startsWith("pending:"),
  );
  const allDistricts =
    canonicalRegionIds.length > 0
      ? await db.district.findMany({
          where: { regionId: { in: canonicalRegionIds } },
          select: { id: true, name: true, regionId: true },
        })
      : [];

  const existingCircuitKeys = new Set(
    existingCircuits.map((circuit) => `${circuit.districtId}|${normalizeLocationName(circuit.name)}`),
  );
  const names = circuitNames();
  const newCircuits: { name: string; code: string; districtId: string }[] = [];
  for (const district of allDistricts) {
    for (let index = 0; index < names.length; index++) {
      const name = names[index];
      if (existingCircuitKeys.has(`${district.id}|${normalizeLocationName(name)}`)) continue;
      newCircuits.push({
        name,
        code: locationCode("CIR", [district.id, name], 1),
        districtId: district.id,
      });
    }
  }

  await createInChunks(db, newCircuits, (chunk) =>
    db.circuit.createMany({ data: chunk, skipDuplicates: true }),
  );

  // Ensure 5 Jokpe School Complex schools in each canonical numbered circuit.
  const circuits = await db.circuit.findMany({
    where: { name: { in: names }, districtId: { in: allDistricts.map((d) => d.id) } },
    select: { id: true, name: true, districtId: true },
  });
  const existingSchools = await db.school.findMany({
    where: { circuitId: { in: circuits.map((c) => c.id) } },
    select: { id: true, name: true, circuitId: true },
  });
  const schoolKeys = new Set(
    existingSchools.map((school) => `${school.circuitId}|${normalizeLocationName(school.name)}`),
  );
  const schoolTemplate = schoolNames();
  const newSchools: {
    name: string;
    code: string;
    circuitId: string;
    districtId: string;
  }[] = [];

  for (const circuit of circuits) {
    for (let index = 0; index < schoolTemplate.length; index++) {
      const name = schoolTemplate[index];
      if (schoolKeys.has(`${circuit.id}|${normalizeLocationName(name)}`)) continue;
      newSchools.push({
        name,
        code: locationCode("SCH", [circuit.districtId, circuit.id, name], index + 1),
        circuitId: circuit.id,
        districtId: circuit.districtId,
      });
    }
  }

  await createInChunks(db, newSchools, (chunk) =>
    db.school.createMany({ data: chunk, skipDuplicates: true }),
  );

  await normalizeComplexClassNames(db);
}

/** Clean up previously created "<level> A" class names in Jokpe school complexes. */
async function normalizeComplexClassNames(db: PrismaClient): Promise<void> {
  const rows = await db.schoolClass.findMany({
    where: { school: { name: { startsWith: "Jokpe School Complex" } } },
    select: { id: true, name: true, level: true, schoolId: true },
  });
  const names = new Set(rows.map((row) => `${row.schoolId}|${row.name}`));
  for (const row of rows) {
    const level = row.level.trim();
    if (!level || row.name !== `${level} A`) continue;
    const targetKey = `${row.schoolId}|${level}`;
    if (names.has(targetKey)) continue;
    try {
      await db.schoolClass.update({ where: { id: row.id }, data: { name: level } });
      names.delete(`${row.schoolId}|${row.name}`);
      names.add(targetKey);
    } catch {
      // Unique race with another writer; leave the existing name intact.
    }
  }
}

let bootstrapPromise: Promise<void> | null = null;

/** Ensures all Ghana regions, districts, circuits and complex schools exist. */
export function ensureGhanaLocations(db: PrismaClient = prisma): Promise<void> {
  if (!bootstrapPromise) {
    bootstrapPromise = seedLocations(db).catch((error) => {
      bootstrapPromise = null; // allow the next request to retry
      throw error;
    });
  }
  return bootstrapPromise;
}

/** Test/CLI helper: reset the in-process bootstrap cache. */
export function resetGhanaLocationBootstrap(): void {
  bootstrapPromise = null;
}

const classesEnsured = new Set<string>();

/**
 * Ensures one school has the 14 standard class levels, created on demand when
 * the registration form asks for its classes (avoids 90k eager class rows).
 */
export async function ensureSchoolClasses(schoolId: string, db: PrismaClient = prisma): Promise<void> {
  if (classesEnsured.has(schoolId)) return;
  const school = await db.school.findUnique({ where: { id: schoolId }, select: { id: true } });
  if (!school) return;
  const existing = await db.schoolClass.findMany({
    where: { schoolId },
    select: { id: true, name: true, level: true },
  });
  const names = new Set(existing.map((row) => row.name));
  for (const row of existing) {
    const level = row.level.trim();
    if (level && row.name === `${level} A` && !names.has(level)) {
      await db.schoolClass.update({ where: { id: row.id }, data: { name: level } });
      names.delete(row.name);
      names.add(level);
    }
  }
  const missing = COMPLEX_CLASSES.filter((row) => !names.has(row.name));
  if (missing.length > 0) {
    await db.schoolClass.createMany({
      data: missing.map((row) => ({ ...row, schoolId })),
      skipDuplicates: true,
    });
  }
  classesEnsured.add(schoolId);
}
