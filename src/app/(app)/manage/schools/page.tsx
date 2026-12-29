import { Role } from "@prisma/client";
import { createSchool, deleteSchool } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Alert, Button, Card, EmptyState, Field, PageHeader, Table, inputClass, tdClass, thClass } from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { circuitWhere, requireScope, schoolWhere } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function SchoolsPage() {
  const scope = await requireScope();
  requireRoles(scope, [Role.SUPER_ADMIN, Role.REGION_ADMIN, Role.DISTRICT_ADMIN, Role.CIRCUIT_ADMIN]);
  const [schools, circuits] = await Promise.all([
    prisma.school.findMany({
      where: schoolWhere(scope),
      include: {
        circuit: { select: { name: true, district: { select: { name: true, region: { select: { name: true } } } } } },
        _count: { select: { users: true, classes: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.circuit.findMany({
      where: circuitWhere(scope),
      include: { district: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <>
      <PageHeader emoji="🏫" title="Schools" subtitle="Basic schools and JHS in your circuit." action={<AreaBadge compact />} />

      <Card tint="bubblegum">
        <h2 className="text-xl font-black text-ink">➕ Add a school</h2>
        <form action={createSchool} className="mt-5 grid gap-4 sm:grid-cols-3">
          <Field label="School name" htmlFor="school-name">
            <input id="school-name" name="name" required minLength={2} placeholder="e.g. Jokpe Model School" className={inputClass} />
          </Field>
          <Field label="School code" htmlFor="school-code">
            <input id="school-code" name="code" required minLength={2} maxLength={20} placeholder="e.g. JMS-001" className={inputClass} />
          </Field>
          <Field label="Circuit" htmlFor="school-circuit">
            {scope.role === Role.CIRCUIT_ADMIN ? (
              <input id="school-circuit" readOnly value={circuits[0]?.name ?? ""} className={`${inputClass} opacity-70`} />
            ) : (
              <select id="school-circuit" name="circuitId" required className={inputClass}>
                {circuits.map((circuit) => (
                  <option key={circuit.id} value={circuit.id}>{circuit.name} · {circuit.district.name}</option>
                ))}
              </select>
            )}
          </Field>
          <div className="sm:col-span-3">
            <Button type="submit" tone="grape" className="w-full text-lg">🏫 Create school</Button>
          </div>
        </form>
      </Card>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black text-ink">Schools you manage ({schools.length})</h2>
        {schools.length === 0 ? (
          <EmptyState emoji="🏫" message="No schools in your area yet." />
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={thClass}>School</th>
                <th className={thClass}>Place</th>
                <th className={thClass}>Code</th>
                <th className={thClass}>People</th>
                <th className={thClass}>Classes</th>
                <th className={thClass}>Action</th>
              </tr>
            </thead>
            <tbody>
              {schools.map((school) => (
                <tr key={school.id}>
                  <td className={tdClass}><span className="font-black">🏫 {school.name}</span></td>
                  <td className={tdClass}>
                    <span className="text-xs font-bold text-ink/60">
                      {school.circuit.district.region.name} › {school.circuit.district.name} › {school.circuit.name}
                    </span>
                  </td>
                  <td className={tdClass}>{school.code}</td>
                  <td className={tdClass}>{school._count.users}</td>
                  <td className={tdClass}>{school._count.classes}</td>
                  <td className={tdClass}>
                    <form action={deleteSchool}>
                      <Button type="submit" name="id" value={school.id} tone="white" disabled={school._count.users > 0} ariaLabel={`Delete school ${school.name}`}>🗑️</Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="mt-3"><Alert kind="info">🔒 You only see schools in your chain. Remove the people first before deleting.</Alert></div>
      </section>
    </>
  );
}
