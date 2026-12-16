import { Role } from "@prisma/client";
import { createClass, deleteClass } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Alert, Button, Card, EmptyState, Field, PageHeader, Table, inputClass, tdClass, thClass } from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { CLASS_LEVELS } from "@/lib/school";
import { classWhere, requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function ClassesPage() {
  const scope = await requireScope();
  requireRoles(scope, [Role.SCHOOL_ADMIN, Role.TEACHER]);

  const classes = await prisma.schoolClass.findMany({
    where: classWhere(scope),
    include: {
      school: { select: { name: true } },
      _count: { select: { students: true, teachers: true, assignments: true } },
    },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <PageHeader emoji="🎒" title="Classes" subtitle="Your classes, learners and teachers." action={<AreaBadge compact />} />

      <Card tint="mint">
        <h2 className="text-xl font-black text-ink">➕ Create a class</h2>
        <form action={createClass} className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Class name" htmlFor="class-name">
            <input id="class-name" name="name" required minLength={2} placeholder="e.g. Basic 1 B" className={inputClass} />
          </Field>
          <Field label="Level (KG 1 → SHS 3)" htmlFor="class-level">
            <select id="class-level" name="level" required defaultValue="" className={inputClass}>
              <option value="">Choose a level…</option>
              {CLASS_LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Button type="submit" tone="grape" className="w-full text-lg">🎒 Create class</Button>
          </div>
        </form>
        <p className="mt-3 text-xs font-bold text-ink/50">
          Promotion order: {CLASS_LEVELS.join(" → ")} → graduation 🎓
        </p>
      </Card>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black text-ink">Classes ({classes.length})</h2>
        {classes.length === 0 ? (
          <EmptyState emoji="🎒" message="No classes yet. Create the first one above!" />
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={thClass}>Class</th>
                <th className={thClass}>School</th>
                <th className={thClass}>Learners</th>
                <th className={thClass}>Teachers</th>
                <th className={thClass}>Assignments</th>
                <th className={thClass}>Action</th>
              </tr>
            </thead>
            <tbody>
              {classes.map((item) => (
                <tr key={item.id}>
                  <td className={tdClass}>
                    <span className="font-black">🎒 {item.name}</span>
                    <span className="ml-2 text-xs font-bold text-ink/50">{item.level}</span>
                  </td>
                  <td className={tdClass}>{item.school.name}</td>
                  <td className={tdClass}>{item._count.students}</td>
                  <td className={tdClass}>{item._count.teachers}</td>
                  <td className={tdClass}>{item._count.assignments}</td>
                  <td className={tdClass}>
                    <form action={deleteClass}>
                      <Button type="submit" name="id" value={item.id} tone="white" title="Delete class" ariaLabel={`Delete class ${item.name}`}>🗑️</Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <p className="mt-3"><Alert kind="info">🔒 Only classes in your school (or your assigned classes) are shown.</Alert></p>
      </section>
    </>
  );
}
