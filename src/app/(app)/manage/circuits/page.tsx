import { Role } from "@prisma/client";
import { createCircuit, deleteCircuit } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Alert, Button, Card, EmptyState, Field, PageHeader, Table, inputClass, tdClass, thClass } from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { circuitWhere, districtWhere, requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function CircuitsPage() {
  const scope = await requireScope();
  requireRoles(scope, [Role.SUPER_ADMIN, Role.REGION_ADMIN, Role.DISTRICT_ADMIN]);
  const [circuits, districts] = await Promise.all([
    prisma.circuit.findMany({
      where: circuitWhere(scope),
      include: { district: { select: { name: true } }, _count: { select: { schools: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.district.findMany({ where: districtWhere(scope), orderBy: { name: "asc" } }),
  ]);

  return (
    <>
      <PageHeader emoji="🧭" title="Circuits" subtitle="Groups of schools inside your district." action={<AreaBadge compact />} />

      <Card tint="sky">
        <h2 className="text-xl font-black text-ink">➕ Add a circuit</h2>
        <form action={createCircuit} className="mt-5 grid gap-4 sm:grid-cols-3">
          <Field label="Circuit name" htmlFor="circuit-name">
            <input id="circuit-name" name="name" required minLength={2} placeholder="e.g. Jokpe Central Circuit" className={inputClass} />
          </Field>
          <Field label="Short code" htmlFor="circuit-code">
            <input id="circuit-code" name="code" required minLength={2} maxLength={10} placeholder="e.g. JCC" className={inputClass} />
          </Field>
          <Field label="District" htmlFor="circuit-district">
            {scope.role === Role.DISTRICT_ADMIN ? (
              <input id="circuit-district" readOnly value={districts[0]?.name ?? ""} className={`${inputClass} opacity-70`} />
            ) : (
              <select id="circuit-district" name="districtId" required className={inputClass}>
                {districts.map((district) => <option key={district.id} value={district.id}>{district.name}</option>)}
              </select>
            )}
          </Field>
          <div className="sm:col-span-3">
            <Button type="submit" tone="grape" className="w-full text-lg">🧭 Create circuit</Button>
          </div>
        </form>
      </Card>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black text-ink">Circuits you manage ({circuits.length})</h2>
        {circuits.length === 0 ? (
          <EmptyState emoji="🧭" message="No circuits in your area yet." />
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={thClass}>Circuit</th>
                <th className={thClass}>District</th>
                <th className={thClass}>Code</th>
                <th className={thClass}>Schools</th>
                <th className={thClass}>Action</th>
              </tr>
            </thead>
            <tbody>
              {circuits.map((circuit) => (
                <tr key={circuit.id}>
                  <td className={tdClass}><span className="font-black">🧭 {circuit.name}</span></td>
                  <td className={tdClass}>{circuit.district.name}</td>
                  <td className={tdClass}>{circuit.code}</td>
                  <td className={tdClass}>{circuit._count.schools}</td>
                  <td className={tdClass}>
                    <form action={deleteCircuit}>
                      <Button type="submit" name="id" value={circuit.id} tone="white" disabled={circuit._count.schools > 0} ariaLabel={`Delete circuit ${circuit.name}`}>🗑️</Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="mt-3"><Alert kind="info">🔒 You only see circuits in your own chain. Delete the schools first.</Alert></div>
      </section>
    </>
  );
}
