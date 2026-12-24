import { NextResponse } from "next/server";
import { getOptionalScope } from "@/lib/scope";
import { getAreaSuspension } from "@/lib/suspension";
import { findCurriculumResource, formatCurriculumHandout } from "@/lib/curriculum-resource-data";
import { isBasicLevel } from "@/lib/curriculum-resources";

export const dynamic = "force-dynamic";

/** Plain-text offline handout for a GES basic-school lesson. Core learning is free. */
export async function GET(request: Request) {
  const scope = await getOptionalScope();
  if (!scope) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (await getAreaSuspension(scope.id))
    return NextResponse.json({ error: "Your area is suspended." }, { status: 403 });

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug") ?? "").trim();
  const level = (url.searchParams.get("level") ?? "").trim();
  if (!isBasicLevel(level)) {
    return NextResponse.json({ error: "Unknown class level." }, { status: 400 });
  }

  const resource = findCurriculumResource(slug, level);
  if (!resource) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  const filename = `Jokpe-EduTrk-GES-${level.replace(/\s+/g, "-")}-${slug}.txt`;
  return new NextResponse(formatCurriculumHandout(resource), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
