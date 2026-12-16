import { NextResponse } from "next/server";
import { Prisma, Role } from "@prisma/client";
import { csvText } from "@/lib/csv";
import { prisma } from "@/lib/prisma";
import { ADMIN_ROLES } from "@/lib/roles";
import { getOptionalScope, userWhere } from "@/lib/scope";
import { getAreaSuspension } from "@/lib/suspension";

export const dynamic = "force-dynamic";

const HEADERS = [
  "id", "name", "email", "role", "active", "mfaEnabled", "region", "district",
  "circuit", "school", "class", "phone",
];

/** Administrative export of only the accounts inside the caller's GES chain. */
export async function GET(request: Request) {
  const scope = await getOptionalScope();
  if (!scope) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (await getAreaSuspension(scope.id))
    return NextResponse.json({ error: "Your area is suspended." }, { status: 403 });
  if (![...ADMIN_ROLES, Role.TEACHER].includes(scope.role))
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });

  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 120);
  const where: Prisma.UserWhereInput = {
    AND: [
      userWhere(scope),
      ...(q ? [{ OR: [
        { name: { contains: q, mode: "insensitive" as const } },
        { email: { contains: q, mode: "insensitive" as const } },
      ] }] : []),
    ],
  };
  const users = await prisma.user.findMany({
    where,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      mfaEnabled: true,
      phone: true,
      region: { select: { name: true } },
      district: { select: { name: true } },
      circuit: { select: { name: true } },
      school: { select: { name: true } },
      class: { select: { name: true } },
    },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    take: 5000,
  });

  const rows: unknown[][] = [HEADERS, ...users.map((user) => [
    user.id, user.name, user.email, user.role, user.active, user.mfaEnabled,
    user.region?.name ?? "", user.district?.name ?? "", user.circuit?.name ?? "",
    user.school?.name ?? "", user.class?.name ?? "", user.phone ?? "",
  ])];
  await prisma.auditLog.create({
    data: {
      actorId: scope.id,
      actorName: scope.name,
      action: "EXPORT_USERS",
      summary: `Exported ${users.length} account(s) to CSV${q ? ` matching "${q}"` : ""}.`,
    },
  });

  return new NextResponse(csvText(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="jokpe-edutrk-users.csv"',
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
