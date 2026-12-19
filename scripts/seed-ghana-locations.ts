import { PrismaClient } from "@prisma/client";
import { GHANA_REGIONS } from "../src/lib/ghana-locations";

const prisma = new PrismaClient();

function slugCode(prefix: string, parts: string[], n: number) {
  const clean = parts.join("-").toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 10);
  return `${prefix}-${clean || "X"}-${n}`;
}

async function main() {
  const circuitsPerDistrict = 40;
  console.log(`Seeding Ghana regions/districts (names only) + ${circuitsPerDistrict} numbered circuits per district...`);

  for (let r = 0; r < GHANA_REGIONS.length; r++) {
    const region = GHANA_REGIONS[r];
    const regionRow = await prisma.region.upsert({
      where: { name: region.name },
      update: { approved: true },
      create: { name: region.name, code: slugCode("REG", [region.name], r + 1), approved: true },
    });

    for (let d = 0; d < region.districts.length; d++) {
      const name = region.districts[d];
      let districtRow = await prisma.district.findFirst({ where: { regionId: regionRow.id, name } });
      if (!districtRow) {
        const districtCode = slugCode("DST", [region.name, name], d + 1);
        districtRow = await prisma.district.create({
          data: { name, code: districtCode, regionId: regionRow.id },
        }).catch(async (e: unknown) => {
          const msg = e instanceof Error ? e.message : String(e);
          if (!msg.toLowerCase().includes("unique")) throw e;
          return prisma.district.create({
            data: { name, code: slugCode("DST", [region.name, name, String(d + 1)], d + 1), regionId: regionRow.id },
          });
        });
      }

      const existing = await prisma.circuit.findMany({
        where: { districtId: districtRow.id },
        select: { name: true },
      });
      const existingNames = new Set(existing.map((c) => c.name));
      const toCreate: { name: string; code: string; districtId: string }[] = [];
      for (let c = 1; c <= circuitsPerDistrict; c++) {
        const circuitName = `Circuit ${c}`;
        if (existingNames.has(circuitName)) continue;
        toCreate.push({
          name: circuitName,
          code: slugCode("CIR", [name, String(c)], r * 10000 + d * 100 + c),
          districtId: districtRow.id,
        });
      }
      if (toCreate.length > 0) {
        // createMany is faster; fall back row-by-row if a code collides.
        try {
          await prisma.circuit.createMany({ data: toCreate, skipDuplicates: true });
        } catch {
          for (const row of toCreate) {
            const exists = await prisma.circuit.findFirst({ where: { districtId: row.districtId, name: row.name }, select: { id: true } });
            if (exists) continue;
            await prisma.circuit.create({ data: row }).catch(() => null);
          }
        }
      }
    }
    console.log(`  ? ${region.name} (${region.districts.length} districts)`);
  }

  const [regions, districts, circuits] = await Promise.all([
    prisma.region.count(),
    prisma.district.count(),
    prisma.circuit.count(),
  ]);
  console.log(`Done. Regions: ${regions}, Districts: ${districts}, Circuits: ${circuits}`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
