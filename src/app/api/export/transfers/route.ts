import { NextResponse } from "next/server";
import { Prisma, Role } from "@prisma/client";
import { csvText } from "@/lib/csv";
import { prisma } from "@/lib/prisma";
import { getOptionalScope } from "@/lib/scope";
import { getAreaSuspension } from "@/lib/suspension";
import { applyDueTransfers } from "@/lib/transfer-runner";
import { transferVisibleWhere } from "@/lib/transfer-visibility";

export const dynamic = "force-dynamic";

const ALLOWED: Role[] = [
  Role.SUPER_ADMIN, Role.REGION_ADMIN, Role.DISTRICT_ADMIN,
  Role.CIRCUIT_ADMIN, Role.SCHOOL_ADMIN,
];

const HEADERS = [
  "id", "learner", "fromSchool", "toSchool", "fromStudentId", "toStudentId",
  "effectiveDate", "status", "stage", "totalStages", "requestedBy", "reason",
  "createdAt", "completedAt",
];

/** Export only transfers that touch the caller's own GES area. */
export async function GET(request: Request) {
  const scope = await getOptionalScope();
  if (!scope) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (await getAreaSuspension(scope.id))
    return NextResponse.json({ error: "Your area is suspended." }, { status: 403 });
  if (!ALLOWED.includes(scope.role))
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });

  await applyDueTransfers();
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 120);
  const where: Prisma.TransferRequestWhereInput = {
    AND: [
      transferVisibleWhere(scope),
      ...(q ? [{ OR: [
        { studentName: { contains: q, mode: "insensitive" as const } },
        { fromSchoolName: { contains: q, mode: "insensitive" as const } },
        { toSchoolName: { contains: q, mode: "insensitive" as const } },
        { fromAdmissionNumber: { contains: q, mode: "insensitive" as const } },
      ] }] : []),
    ],
  };
  const transfers = await prisma.transferRequest.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 5000,
  });

  const rows: unknown[][] = [HEADERS, ...transfers.map((transfer) => [
    transfer.id,
    transfer.studentName,
    transfer.fromSchoolName,
    transfer.toSchoolName,
    transfer.fromAdmissionNumber,
    transfer.toAdmissionNumber ?? "",
    transfer.effectiveDate.toISOString().slice(0, 10),
    transfer.status,
    transfer.currentStage + 1,
    transfer.totalStages,
    transfer.requestedByName,
    transfer.reason,
    transfer.createdAt.toISOString(),
    transfer.completedAt?.toISOString() ?? "",
  ])];
  await prisma.auditLog.create({
    data: {
      actorId: scope.id,
      actorName: scope.name,
      action: "EXPORT_TRANSFERS",
      summary: `Exported ${transfers.length} transfer(s) to CSV${q ? ` matching "${q}"` : ""}.`,
    },
  });

  return new NextResponse(csvText(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="jokpe-edutrk-transfers.csv"',
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
