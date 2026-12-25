import { prisma } from "../src/lib/prisma";
import { ghanaLocationTotals, ensureGhanaLocations } from "../src/lib/ensure-ghana-locations";

/**
 * Seed Ghana regions, districts, 5 numbered circuits per district and
 * 5 Jokpe School Complex schools per circuit (names only).
 * Usage: npm run seed:ghana
 *
 * Shares the exact idempotent bootstrap used at runtime by student
 * self-registration, so the CLI and the app can never drift apart.
 */
async function main() {
  const expected = ghanaLocationTotals();
  console.log(
    `Ensuring ${expected.regions} regions, ${expected.districts} districts, ` +
      `${expected.circuits} circuits (Circuit 1–5 per district) and ` +
      `${expected.schools} schools (Jokpe School Complex1–5 per circuit)...`,
  );
  await ensureGhanaLocations(prisma);

  const [regions, districts, circuits, schools] = await Promise.all([
    prisma.region.count({ where: { approved: true } }),
    prisma.district.count(),
    prisma.circuit.count(),
    prisma.school.count(),
  ]);
  console.log(
    `Done. Approved regions: ${regions}, Districts: ${districts}, Circuits: ${circuits}, Schools: ${schools}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
