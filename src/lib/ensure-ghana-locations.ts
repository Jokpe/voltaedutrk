/**
 * Idempotent Ghana location bootstrap for student self-registration.
 *
 * The registration form needs real Region, District and Circuit rows so the
 * selected IDs can be saved on the Student user. If a deployment has regions
 * but no districts/circuits (because `npm run seed:ghana` was never run), this
 * module ensures the full GES location tree exists on demand.
 *
 * Safe to call from concurrent requests and CLI scripts: every generated row
 * has a deterministic unique `code`, and all inserts use `skipDuplicates`.
 * Display names stay clean (no GhanaPostGPS initials); codes are internal only.
 */

import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { GHANA_REGIONS } from "@/lib/ghana-locations";

export const CIRCUITS_PER_DISTRICT = 40;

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

/** `Circuit 1`, `Circuit 2`, … `Circuit 40` — no initials. */
export function circuitNames(): string[] {
  return Array.from({ length: CIRCUITS_PER_DISTRICT }, (_, index) => `Circuit ${index + 1}`);
}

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
  return {
    regions: GHANA_REGIONS.length,
    districts,
    circuits: districts * CIRCUITS_PER_DISTRICT,
  };
}

type RegionRow = { id: string; name: string; approved: boolean };
type DistrictRow = { id: string; name: string; regionId: string };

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
  for (let r = 0; r < GHANA_REGIONS.length; r++) {
    const region = GHANA_REGIONS[r];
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
    await db.district.createMany({ data: newDistricts, skipDuplicates: true });
  }

  // Reload districts once so every district (canonical or legacy) gets numbered circuits.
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

  const CHUNK = 500;
  for (let offset = 0; offset < newCircuits.length; offset += CHUNK) {
    await db.circuit.createMany({
      data: newCircuits.slice(offset, offset + CHUNK),
      skipDuplicates: true,
    });
  }
}

let bootstrapPromise: Promise<void> | null = null;

/** Ensures all Ghana regions, districts and numbered circuits exist. */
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
