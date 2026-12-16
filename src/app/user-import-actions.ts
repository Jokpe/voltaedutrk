"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { parseCsv } from "@/lib/csv";
import { getAreaSuspension } from "@/lib/suspension";
import { prisma } from "@/lib/prisma";
import { canManage, ADMIN_ROLES } from "@/lib/roles";
import { getOptionalScope, inheritedScope, type GeoTarget, type Scope } from "@/lib/scope";
import type { ImportRowPreview, ImportState } from "@/lib/user-import";
import {
  createUserAccounts, prepareUserAccount, type CreateUserInput,
} from "@/lib/user-service";

const MAX_IMPORT_ROWS = 200;
const MAX_CSV_BYTES = 512 * 1024;

async function importer(): Promise<Scope> {
  const scope = await getOptionalScope();
  if (!scope) throw new Error("Your session has expired. Sign in again.");
  if (await getAreaSuspension(scope.id)) throw new Error("Your area is suspended.");
  if (![...ADMIN_ROLES, Role.TEACHER].includes(scope.role))
    throw new Error("You are not allowed to import accounts.");
  return scope;
}

function value(row: Record<string, string>, key: string): string {
  return (row[key] ?? "").trim();
}

function list(valueText: string): string[] {
  return valueText.split(/[;|]/).map((item) => item.trim()).filter(Boolean);
}

/** Blank cells inherit the caller's area, exactly like the People form. */
function geoFrom(scope: Scope, row: Record<string, string>): GeoTarget {
  const geo = inheritedScope(scope);
  if (scope.role === Role.SUPER_ADMIN) {
    return {
      regionId: value(row, "regionId") || null,
      districtId: value(row, "districtId") || null,
      circuitId: value(row, "circuitId") || null,
      schoolId: value(row, "schoolId") || null,
    };
  }
  if (scope.role === Role.REGION_ADMIN) {
    geo.districtId = value(row, "districtId") || null;
    geo.circuitId = value(row, "circuitId") || null;
    geo.schoolId = value(row, "schoolId") || null;
  } else if (scope.role === Role.DISTRICT_ADMIN) {
    geo.circuitId = value(row, "circuitId") || null;
    geo.schoolId = value(row, "schoolId") || null;
  } else if (scope.role === Role.CIRCUIT_ADMIN) {
    geo.schoolId = value(row, "schoolId") || null;
  }
  return geo;
}

function toInput(scope: Scope, row: Record<string, string>): CreateUserInput {
  const roleText = value(row, "role").toUpperCase();
  if (!Object.values(Role).includes(roleText as Role))
    throw new Error(`Unknown role "${roleText}".`);
  const role = roleText as Role;
  if (!canManage(scope.role, role)) throw new Error(`You cannot create ${role} accounts.`);

  return {
    role,
    name: value(row, "name"),
    email: value(row, "email"),
    password: value(row, "password"),
    emoji: value(row, "emoji") || null,
    phone: value(row, "phone") || null,
    ...geoFrom(scope, row),
    classId: value(row, "classId") || null,
    classIds: list(value(row, "classIds")),
    childIds: list(value(row, "childIds")),
  };
}

/** Parse and validate every row. Returns inputs plus line-numbered errors. */
async function readRows(
  scope: Scope,
  csv: string
): Promise<{ inputs: CreateUserInput[]; previews: ImportRowPreview[]; errors: string[] }> {
  if (Buffer.byteLength(csv, "utf8") > MAX_CSV_BYTES)
    throw new Error("That CSV is too large (512 KB limit).");

  const rows = parseCsv(csv);
  if (rows.length < 2) throw new Error("The CSV has no learner rows.");
  const headers = rows[0].map((header) => header.trim().toLowerCase());
  for (const column of ["role", "name", "email", "password"] as const) {
    if (!headers.includes(column)) throw new Error(`The CSV is missing the "${column}" column.`);
  }
  if (rows.length - 1 > MAX_IMPORT_ROWS)
    throw new Error(`Import at most ${MAX_IMPORT_ROWS} accounts at a time.`);

  const inputs: CreateUserInput[] = [];
  const previews: ImportRowPreview[] = [];
  const errors: string[] = [];
  const emails = new Set<string>();

  for (let index = 1; index < rows.length; index += 1) {
    const line = index + 1;
    const row = Object.fromEntries(headers.map((header, position) => [header, rows[index][position] ?? ""]));
    try {
      const input = toInput(scope, row);
      const email = input.email.trim().toLowerCase();
      if (emails.has(email)) throw new Error("This email appears twice in the CSV.");
      emails.add(email);
      const prepared = await prepareUserAccount(scope, input);
      inputs.push(input);
      previews.push({
        line,
        role: prepared.role,
        name: prepared.name,
        email: prepared.email,
        schoolId: prepared.placement.schoolId ?? null,
      });
    } catch (error) {
      errors.push(`Row ${line}: ${error instanceof Error ? error.message : "Invalid row."}`);
    }
  }
  return { inputs, previews, errors };
}

async function logImport(scope: Scope, action: string, summary: string) {
  await prisma.auditLog.create({
    data: { actorId: scope.id, actorName: scope.name, action, summary },
  });
}

/** Dry-run only validates; commit revalidates and writes every row atomically. */
export async function importUsers(
  _previous: ImportState,
  formData: FormData
): Promise<ImportState> {
  try {
    const scope = await importer();
    const mode = String(formData.get("mode") ?? "preview");
    const csv = String(formData.get("csv") ?? "");
    const parsed = await readRows(scope, csv);

    if (parsed.errors.length > 0) {
      await logImport(scope, "IMPORT_USERS_FAILED", `${parsed.errors.length} invalid row(s) in dry run.`);
      return {
        status: "error",
        message: `Found ${parsed.errors.length} problem${parsed.errors.length === 1 ? "" : "s"}. Nothing was created.`,
        errors: parsed.errors,
        rows: parsed.previews,
        count: parsed.previews.length,
      };
    }

    if (mode === "preview") {
      await logImport(scope, "IMPORT_USERS_PREVIEW", `Validated ${parsed.inputs.length} CSV account(s).`);
      return {
        status: "ready",
        message: `${parsed.inputs.length} row${parsed.inputs.length === 1 ? "" : "s"} ready. Review, then commit.`,
        errors: [],
        rows: parsed.previews,
        count: parsed.inputs.length,
      };
    }
    if (mode !== "commit") throw new Error("Unknown import mode.");

    const ids = await createUserAccounts(scope, parsed.inputs);
    await logImport(scope, "IMPORT_USERS", `Imported ${ids.length} account(s) from CSV.`);
    revalidatePath("/manage/users");
    return {
      status: "done",
      message: `${ids.length} account${ids.length === 1 ? "" : "s"} created.`,
      errors: [],
      rows: parsed.previews,
      count: ids.length,
    };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "The import could not be completed.",
      errors: [],
      rows: [],
      count: 0,
    };
  }
}
