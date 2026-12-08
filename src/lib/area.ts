import { prisma } from "@/lib/prisma";
import type { Scope } from "@/lib/scope";

export type AreaNode = { id: string; label: string; emoji: string };

/**
 * Resolves the real names of the logged-in user's place in the GES chain.
 * Every admin therefore sees their OWN region / district / circuit / school name.
 */
export async function getAreaChain(scope: Scope): Promise<AreaNode[]> {
  const chain: AreaNode[] = [];

  if (scope.regionId) {
    const region = await prisma.region.findUnique({
      where: { id: scope.regionId },
      select: { id: true, name: true },
    });
    if (region) chain.push({ id: region.id, label: region.name, emoji: "🌍" });
  }
  if (scope.districtId) {
    const district = await prisma.district.findUnique({
      where: { id: scope.districtId },
      select: { id: true, name: true },
    });
    if (district) chain.push({ id: district.id, label: district.name, emoji: "🏙️" });
  }
  if (scope.circuitId) {
    const circuit = await prisma.circuit.findUnique({
      where: { id: scope.circuitId },
      select: { id: true, name: true },
    });
    if (circuit) chain.push({ id: circuit.id, label: circuit.name, emoji: "🧭" });
  }
  if (scope.schoolId) {
    const school = await prisma.school.findUnique({
      where: { id: scope.schoolId },
      select: { id: true, name: true },
    });
    if (school) chain.push({ id: school.id, label: school.name, emoji: "🏫" });
  }

  return chain;
}

/** Deepest known place name, e.g. "Jokpe Central Circuit" or "National". */
export async function getAreaLabel(scope: Scope): Promise<string> {
  const chain = await getAreaChain(scope);
  return chain.length ? chain[chain.length - 1].label : "National";
}

/** Human-readable breadcrumb, e.g. "Volta Region › Jokpe Municipal District". */
export async function getAreaCrumbs(scope: Scope): Promise<string> {
  const chain = await getAreaChain(scope);
  return chain.length ? chain.map((node) => node.label).join(" › ") : "All regions";
}
