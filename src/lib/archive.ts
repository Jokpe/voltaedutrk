import { createHash } from "node:crypto";

/**
 * Deterministic JSON for integrity checks. Postgres `jsonb` does not preserve
 * object key order, so a hash of `JSON.stringify(readSnapshot)` would always
 * look tampered with even when the archive is intact.
 */
function canonicalize(value: unknown): unknown {
  // Normalise Dates / Prisma Decimal-like values into plain JSON first.
  const plain = JSON.parse(JSON.stringify(value ?? null)) as unknown;
  if (Array.isArray(plain)) return plain.map(canonicalize);
  if (plain && typeof plain === "object") {
    const entries = Object.entries(plain as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return Object.fromEntries(entries.map(([key, item]) => [key, canonicalize(item)]));
  }
  return plain;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

export function snapshotDigest(value: unknown): string {
  return createHash("sha256").update(canonicalJson(value)).digest("hex");
}

/** True when a sealed snapshot still matches the hash written with it. */
export function verifySnapshot(value: unknown, expectedHash: string): boolean {
  return snapshotDigest(value) === expectedHash;
}
