import { Role } from "@prisma/client";
import { createSubject, deleteSubject } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Alert, Button, Card, EmptyState, Field, PageHeader, Table, inputClass, tdClass, thClass } from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { ADMIN_ROLES } from "@/lib/roles";
import { requireScope, schoolWhere } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function SubjectsPage() {
  const scope = await requireScope();
  requireRoles(scope, ADMIN_ROLES);

  const [subjects, schools] = await Promise.all([
    prisma.subject.findMany({
      where: {
        OR: [{ schoolId: null }, ...(scope.schoolId ? [{ schoolId: scope.schoolId }] : [])],
      },
      include: { school: { select: { name: true } }, _count: { select: { scores: true } } },
      orderBy: { name: "asc" },
    }),
    scope.role === Role.SUPER_ADMIN
      ? prisma.school.findMany({ where: schoolWhere(scope), orderBy: { name: "asc" } })
      : Promise.resolve([]),
  ]);

  return (
    <>
      <PageHeader emoji="📘" title="Subjects" subtitle="The topics your learners study." action={<AreaBadge compact />} />

      <Card tint="sky">
        <h2 className="text-xl font-black text-ink">➕ Add a subject</h2>
        <form action={createSubject} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Subject name" htmlFor="subject-name">
            <input id="subject-name" name="name" required minLength={2} placeholder="e.g. Mathematics" className={inputClass} />
          </Field>
          <Field label="Code" htmlFor="subject-code">
            <input id="subject-code" name="code" required minLength={2} maxLength={10} placeholder="e.g. MTH" className={inputClass} />
          </Field>
          <Field label="Emoji" htmlFor="subject-emoji">
            <input id="subject-emoji" name="emoji" defaultValue="📘" maxLength={8} className={inputClass} />
          </Field>
          {scope.role === Role.SUPER_ADMIN && (
            <Field label="School (blank = national)" htmlFor="subject-school">
              <select id="subject-school" name="schoolId" className={inputClass}>
                <option value="">— national —</option>
                {schools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}
              </select>
            </Field>
          )}
          <div className="sm:col-span-2 lg:col-span-4">
            <Button type="submit" tone="grape" className="w-full text-lg">📘 Add subject</Button>
          </div>
        </form>
      </Card>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black text-ink">Available subjects ({subjects.length})</h2>
        {subjects.length === 0 ? (
          <EmptyState emoji="📘" message="No subjects yet." />
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={thClass}>Subject</th>
                <th className={thClass}>Code</th>
                <th className={thClass}>Scope</th>
                <th className={thClass}>Scores</th>
                <th className={thClass}>Action</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((subject) => (
                <tr key={subject.id}>
                  <td className={tdClass}><span className="text-xl">{subject.emoji}</span> <span className="font-black">{subject.name}</span></td>
                  <td className={tdClass}>{subject.code}</td>
                  <td className={tdClass}>{subject.school?.name ?? "National"}</td>
                  <td className={tdClass}>{subject._count.scores}</td>
                  <td className={tdClass}>
                    <form action={deleteSubject}>
                      <Button type="submit" name="id" value={subject.id} tone="white" ariaLabel={`Delete subject ${subject.name}`}>🗑️</Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <p className="mt-3"><Alert kind="info">🔒 National subjects are shared by every school. School subjects stay in one school.</Alert></p>
      </section>
    </>
  );
}
