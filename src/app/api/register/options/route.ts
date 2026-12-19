import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const parentId = (searchParams.get("parentId") ?? "").trim();

  if (type === "districts") {
    if (!parentId) return NextResponse.json([]);
    const rows = await prisma.district.findMany({
      where: { regionId: parentId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 500,
    });
    return NextResponse.json(rows);
  }

  if (type === "circuits") {
    if (!parentId) return NextResponse.json([]);
    const rows = await prisma.circuit.findMany({
      where: { districtId: parentId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 500,
    });
    return NextResponse.json(rows);
  }

  if (type === "schools") {
    if (!parentId) return NextResponse.json([]);
    const rows = await prisma.school.findMany({
      where: { circuitId: parentId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 500,
    });
    return NextResponse.json(rows);
  }

  if (type === "classes") {
    if (!parentId) return NextResponse.json([]);
    const rows = await prisma.schoolClass.findMany({
      where: { schoolId: parentId },
      select: { id: true, name: true, level: true },
      orderBy: [{ level: "asc" }, { name: "asc" }],
      take: 500,
    });
    return NextResponse.json(rows);
  }

  return NextResponse.json([]);
}
