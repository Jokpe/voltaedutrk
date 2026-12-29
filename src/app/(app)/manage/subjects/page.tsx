import { Role } from "@prisma/client";
import { createSubject, deleteSubject } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Alert, Button, Card, EmptyState, Field, PageHeader, Table, inputClass, tdClass, thClass } from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { ADMIN_ROLES } from "@/lib/roles";
import { requireScope } from "@/lib/scope";
import { DEFAULT_SUBJECTS, SUBJECT_SCOPE_NOTE } from "@/lib/subjects";

export const dynamic = "force-dynamic";

export default async function SubjectsPage() {
  const scope = await requireScope();
  requireRoles(scope, ADMIN_ROLES);

  const subjects = await prisma.subject.findMany({
    where: { schoolId: null },
    include: { _count: { select: { scores: true, classLinks: true } } },
    orderBy: { name: "asc" },
  });
  const existingCodes = new Set(subjects.map((subject) => subject.code.toUpperCase()));
  const missingDefaults = DEFAULT_SUBJECTS.filter((subject) => !existingCodes.has(subject.code));

  return (
    <>
      <PageHeader emoji="??" title="Subjects" subtitle="The national subject catalog used by every school." action={<AreaBadge compact />} />

      <Card tint="sky">
        <h2 className="text-xl font-black text-ink">National subjects</h2>
        <p className="mt-2 text-sm font-semibold text-ink/60">{SUBJECT_SCOPE_NOTE}</p>
        {missingDefaults.length > 0 && (
          <p className="mt-3 text-sm font-bold text-ink/70">
            Suggested defaults not added yet: {missingDefaults.map((subject) => subject.name).join(", ")}.
          </p>
        )}
      </Card>

      {scope.role === Role.SUPER_ADMIN ? (
        <Card tint="mint" className="mt-6">
          <h2 className="text-xl font-black text-ink">Add a subject (Super Admin)</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            Add a national subject. It becomes available for every school to assign to classes.
          </p>
          {missingDefaults.length > 0 && (
            <form action={createSubject} className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <Field label="Add a suggested default" htmlFor="default-subject">
                <select id="default-subject" name="code" className={inputClass} defaultValue={missingDefaults[0]?.code ?? ""}>
                  {missingDefaults.map((subject) => (
                    <option key={subject.code} value={subject.code}>
                      {subject.emoji} {subject.name} ({subject.code})
                    </option>
                  ))}
                </select>
              </Field>
              <input type="hidden" name="name" value="" />
              <Button type="submit" tone="grape">Add default</Button>
            </form>
          )}
          <form action={createSubject} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Subject name" htmlFor="subject-name">
              <input id="subject-name" name="name" required minLength={2} placeholder="e.g. Creative Arts" className={inputClass} />
            </Field>
            <Field label="Code" htmlFor="subject-code">
              <input id="subject-code" name="code" required minLength={2} maxLength={10} placeholder="e.g. CAT" className={inputClass} />
            </Field>
            <Field label="Emoji" htmlFor="subject-emoji">
              <input id="subject-emoji" name="emoji" defaultValue="??" maxLength={8} className={inputClass} />
            </Field>
            <div className="flex items-end">
              <Button type="submit" tone="grape" className="w-full text-lg">Add subject</Button>
            </div>
          </form>
        </Card>
      ) : (
        <div className="mt-6"><Alert kind="info">Only the Developer / Super Admin can add or remove national subjects. You can assign the subjects below to classes in your school.</Alert></div>
      )}

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black text-ink">Available subjects ({subjects.length})</h2>
        {subjects.length === 0 ? (
          <EmptyState emoji="??" message="No subjects yet. The Super Admin can add the default subjects." />
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={thClass}>Subject</th>
                <th className={thClass}>Code</th>
                <th className={thClass}>Class links</th>
                <th className={thClass}>Scores</th>
                <th className={thClass}>Action</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((subject) => {
                const isDefault = DEFAULT_SUBJECTS.some((item) => item.code === subject.code.toUpperCase());
                return (
                  <tr key={subject.id}>
                    <td className={tdClass}>
                      <span className="text-xl">{subject.emoji}</span>{" "}
                      <span className="font-black">{subject.name}</span>
                      {isDefault && <span className="ml-2 rounded-full bg-mint/20 px-2 py-0.5 text-[10px] font-black uppercase text-ink/60">Default</span>}
                    </td>
                    <td className={tdClass}>{subject.code}</td>
                    <td className={tdClass}>{subject._count.classLinks}</td>
                    <td className={tdClass}>{subject._count.scores}</td>
                    <td className={tdClass}>
                      {scope.role === Role.SUPER_ADMIN ? (
                        <form action={deleteSubject}>
                          <Button type="submit" name="id" value={subject.id} tone="white" ariaLabel={`Delete subject ${subject.name}`}>Remove</Button>
                        </form>
                      ) : (
                        <span className="text-xs font-bold text-ink/45">Super Admin only</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
        <div className="mt-3"><Alert kind="info">Science covers Agric, Technical Drawing and other science-related branches. Religious studies is not offered.</Alert></div>
      </section>
    </>
  );
}
