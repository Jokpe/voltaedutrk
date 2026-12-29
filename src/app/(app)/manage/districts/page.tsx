import { Role } from "@prisma/client";
import { createDistrict, deleteDistrict } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Alert, Button, Card, EmptyState, Field, PageHeader, Table, inputClass, tdClass, thClass } from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { districtWhere, regionWhere, requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function DistrictsPage() {
  const scope = await requireScope();
  requireRoles(scope, [Role.SUPER_ADMIN, Role.REGION_ADMIN]);
  const [districts, regions] = await Promise.all([
    prisma.district.findMany({
      where: districtWhere(scope),
      include: {
        region: { select: { name: true } },
        _count: { select: { circuits: true, users: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.region.findMany({ where: regionWhere(scope), orderBy: { name: "asc" } }),
  ]);

  return (
    <>
      <PageHeader emoji="🏙️" title="Districts" subtitle="Municipalities and districts inside your region." action={<AreaBadge compact />} />

      <Card tint="mint">
        <h2 className="text-xl font-black text-ink">➕ Add a district</h2>
        <form action={createDistrict} className="mt-5 grid gap-4 sm:grid-cols-3">
          <Field label="District name" htmlFor="district-name">
            <input id="district-name" name="name" required minLength={2} placeholder="e.g. Hohoe Municipal District" className={inputClass} />
          </Field>
          <Field label="Short code" htmlFor="district-code">
            <input id="district-code" name="code" required minLength={2} maxLength={10} placeholder="e.g. HHM" className={inputClass} />
          </Field>
          <Field label="Region" htmlFor="district-region">
            {scope.role === Role.SUPER_ADMIN ? (
              <select id="district-region" name="regionId" required className={inputClass}>
                {regions.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)}
              </select>
            ) : (
              <input id="district-region" readOnly value={regions[0]?.name ?? ""} className={`${inputClass} opacity-70`} />
            )}
          </Field>
          <div className="sm:col-span-3">
            <Button type="submit" tone="grape" className="w-full text-lg">🏙️ Create district</Button>
          </div>
        </form>
      </Card>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black text-ink">Districts you manage ({districts.length})</h2>
        {districts.length === 0 ? (
          <EmptyState emoji="🏙️" message="No districts in your area yet." />
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={thClass}>District</th>
                <th className={thClass}>Region</th>
                <th className={thClass}>Code</th>
                <th className={thClass}>Circuits</th>
                <th className={thClass}>Action</th>
              </tr>
            </thead>
            <tbody>
              {districts.map((district) => (
                <tr key={district.id}>
                  <td className={tdClass}><span className="font-black">🏙️ {district.name}</span></td>
                  <td className={tdClass}>{district.region.name}</td>
                  <td className={tdClass}>{district.code}</td>
                  <td className={tdClass}>{district._count.circuits}</td>
                  <td className={tdClass}>
                    <form action={deleteDistrict}>
                      <Button type="submit" name="id" value={district.id} tone="white" disabled={district._count.circuits > 0} ariaLabel={`Delete district ${district.name}`}>🗑️</Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="mt-3"><Alert kind="info">🔒 You only see districts in your own region. Delete the circuits first.</Alert></div>
      </section>
    </>
  );
}
