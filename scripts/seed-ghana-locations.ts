import { prisma } from "../src/lib/prisma";
import { ghanaLocationTotals, ensureGhanaLocations } from "../src/lib/ensure-ghana-locations";

/**
 * Seed Ghana regions, districts and numbered circuits (names only).
 * Usage: npm run seed:ghana
 *
 * Shares the exact idempotent bootstrap used at runtime by student
 * self-registration, so the CLI and the app can never drift apart.
 */
async function main() {
  const expected = ghanaLocationTotals();
  console.log(
    `Ensuring ${expected.regions} regions, ${expected.districts} districts and ` +
      `${expected.circuits} numbered circuits (Circuit 1–40 per district)...`,
  );
  await ensureGhanaLocations(prisma);

  const [regions, districts, circuits] = await Promise.all([
    prisma.region.count({ where: { approved: true } }),
    prisma.district.count(),
    prisma.circuit.count(),
  ]);
  console.log(`Done. Approved regions: ${regions}, Districts: ${districts}, Circuits: ${circuits}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
