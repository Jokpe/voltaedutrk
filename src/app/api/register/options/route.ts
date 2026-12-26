import { NextResponse } from "next/server";
import { ensureGhanaLocations, ensureSchoolClasses } from "@/lib/ensure-ghana-locations";
import { prisma } from "@/lib/prisma";
import { CLASS_LEVELS } from "@/lib/school";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const parentId = (searchParams.get("parentId") ?? "").trim();

  if (!["districts", "circuits", "schools", "classes"].includes(type ?? "")) {
    return NextResponse.json([], { headers: NO_STORE });
  }
  if (!parentId) return NextResponse.json([], { headers: NO_STORE });

  try {
    // Guarantees region/district/circuit rows exist even on a fresh database.
    await ensureGhanaLocations();
  } catch (error) {
    console.error("[register/options] location bootstrap failed:", error);
    return NextResponse.json(
      { error: "Could not load Ghana locations. Please retry." },
      { status: 503, headers: NO_STORE },
    );
  }

  try {
    if (type === "districts") {
      const rows = await prisma.district.findMany({
        where: { regionId: parentId },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
        take: 500,
      });
      return NextResponse.json(rows, { headers: NO_STORE });
    }

    if (type === "circuits") {
      const rows = await prisma.circuit.findMany({
        where: { districtId: parentId },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
        take: 500,
      });
      return NextResponse.json(rows, { headers: NO_STORE });
    }

    if (type === "schools") {
      const rows = await prisma.school.findMany({
        where: { circuitId: parentId },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
        take: 500,
      });
      return NextResponse.json(rows, { headers: NO_STORE });
    }

    await ensureSchoolClasses(parentId);
    const rows = await prisma.schoolClass.findMany({
      where: { schoolId: parentId },
      select: { id: true, name: true, level: true },
      orderBy: [{ level: "asc" }, { name: "asc" }],
      take: 500,
    });
    const rank = (level: string) => {
      const index = CLASS_LEVELS.indexOf(level.trim() as (typeof CLASS_LEVELS)[number]);
      return index < 0 ? CLASS_LEVELS.length : index;
    };
    rows.sort((a, b) => rank(a.level) - rank(b.level) || a.name.localeCompare(b.name));
    return NextResponse.json(rows, { headers: NO_STORE });
  } catch (error) {
    console.error(`[register/options] failed to load ${type}:`, error);
    return NextResponse.json(
      { error: `Could not load ${type}. Please retry.` },
      { status: 500, headers: NO_STORE },
    );
  }
}
