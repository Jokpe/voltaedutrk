import { Role } from "@prisma/client";
import { createRegion, deleteRegion } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Alert, Button, Card, EmptyState, Field, PageHeader, Table, inputClass, tdClass, thClass } from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { AREA_STATUS_LABEL, areaStatus } from "@/lib/control";
import { prisma } from "@/lib/prisma";
import { regionWhere, requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function RegionsPage() {
  const scope = await requireScope();
  requireRoles(scope, [Role.SUPER_ADMIN]);
  const regions = await prisma.region.findMany({
    where: regionWhere(scope),
    include: { _count: { select: { districts: true, users: true } } },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <PageHeader emoji="🌍" title="Regions" subtitle="The biggest branches of the Jokpe EduTrk family tree." action={<AreaBadge compact />} />

      <Card tint="sunshine">
        <h2 className="text-xl font-black text-ink">➕ Add a region</h2>
        <p className="mt-1 text-sm font-semibold text-ink/60">Only the developer can create regions.</p>
        <form action={createRegion} className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Region name" htmlFor="region-name">
            <input id="region-name" name="name" required minLength={2} placeholder="e.g. Volta Region" className={inputClass} />
          </Field>
          <Field label="Short code" htmlFor="region-code">
            <input id="region-code" name="code" required minLength={2} maxLength={10} placeholder="e.g. VOL" className={inputClass} />
          </Field>
          <label className="flex items-center gap-3 rounded-2xl border-2 border-ink/10 bg-white/70 px-4 py-3 text-sm font-extrabold text-ink sm:col-span-2">
            <input type="checkbox" name="pending" value="1" className="h-5 w-5 accent-grape" />
            ⏳ Queue for approval in the Control Room (people cannot sign in yet)
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" tone="grape" className="w-full text-lg">🌍 Create region</Button>
          </div>
        </form>
      </Card>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black text-ink">All regions ({regions.length})</h2>
        {regions.length === 0 ? (
          <EmptyState emoji="🗺️" message="No regions yet. Add the first one above!" />
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={thClass}>Region</th>
                <th className={thClass}>Code</th>
                <th className={thClass}>Status</th>
                <th className={thClass}>Districts</th>
                <th className={thClass}>People</th>
                <th className={thClass}>Action</th>
              </tr>
            </thead>
            <tbody>
              {regions.map((region) => (
                <tr key={region.id}>
                  <td className={tdClass}><span className="font-black">🌍 {region.name}</span></td>
                  <td className={tdClass}><span className="rounded-full bg-sky/25 px-3 py-1 text-xs font-extrabold">{region.code}</span></td>
                  <td className={tdClass}>
                    <span className={`rounded-full px-3 py-1 text-xs font-black ${
                      areaStatus(region.approved, region.suspendedAt) === "ACTIVE" ? "bg-mint text-white" :
                      areaStatus(region.approved, region.suspendedAt) === "PENDING" ? "bg-sunshine text-ink" : "bg-bubblegum text-white"
                    }`}>
                      {AREA_STATUS_LABEL[areaStatus(region.approved, region.suspendedAt)]}
                    </span>
                  </td>
                  <td className={tdClass}>{region._count.districts}</td>
                  <td className={tdClass}>{region._count.users}</td>
                  <td className={tdClass}>
                    <form action={deleteRegion}>
                      <Button type="submit" name="id" value={region.id} tone="white" disabled={region._count.districts > 0} title="Remove its districts first" ariaLabel={`Delete region ${region.name}`}>
                        🗑️
                      </Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="mt-3"><Alert kind="info">🔒 A region can only be deleted when it has no districts inside it.</Alert></div>
      </section>
    </>
  );
}
