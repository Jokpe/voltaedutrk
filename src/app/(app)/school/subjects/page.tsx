import { Role } from "@prisma/client";
import { assignSubjectsToClass, removeClassSubject } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Alert, Button, Card, EmptyState, Field, PageHeader, Table, inputClass, labelClass, tdClass, thClass } from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireScope, schoolIdFor } from "@/lib/scope";
import { classLabel } from "@/lib/school";

export const dynamic = "force-dynamic";

export default async function AssignSubjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string }>;
}) {
  const scope = await requireScope();
  requireRoles(scope, [Role.SCHOOL_ADMIN]);
  const schoolId = schoolIdFor(scope);
  const params = await searchParams;

  // National subject catalog (managed by Super Admin).
  const [classes, subjects, teachers] = await Promise.all([
    prisma.schoolClass.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.subject.findMany({
      where: { schoolId: null },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: { role: Role.TEACHER, schoolId, active: true },
      select: { id: true, name: true, emoji: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const selected = classes.find((item) => item.id === params.classId) ?? classes[0];

  const links = selected
    ? await prisma.classSubject.findMany({
        where: { classId: selected.id },
        include: {
          subject: { select: { name: true, emoji: true } },
          teacher: { select: { name: true, emoji: true } },
        },
        orderBy: { subject: { name: "asc" } },
      })
    : [];

  return (
    <>
      <PageHeader
        emoji="📚"
        title="Assign subjects"
        subtitle="Choose which subjects each class studies — and who teaches them."
        action={<AreaBadge compact />}
      />

      {classes.length === 0 ? (
        <Card><EmptyState emoji="🎒" message="Create a class first, then assign subjects to it." /></Card>
      ) : (
        <>
          <Card tint="sky">
            <form method="get" className="grid gap-3 sm:max-w-md">
              <Field label="Choose a class 🏫" htmlFor="subject-class">
                <select id="subject-class" name="classId" defaultValue={selected.id} className={inputClass}>
                  {classes.map((item) => <option key={item.id} value={item.id}>{classLabel(item.name, item.level)}</option>)}
                </select>
              </Field>
              <Button type="submit" tone="grape">🔎 Show subjects</Button>
            </form>
          </Card>

          <Card tint="mint" className="mt-6">
            <h2 className="text-xl font-black text-ink">➕ Assign to {selected.name}</h2>
            <form action={assignSubjectsToClass} className="mt-5">
              <input type="hidden" name="classId" value={selected.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                {subjects.map((subject) => (
                  <div key={subject.id} className="rounded-3xl border-[3px] border-ink/10 bg-white p-4">
                    <label className="flex cursor-pointer items-center gap-2 text-sm font-black text-ink">
                      <input type="checkbox" name="subjectIds" value={subject.id} className="h-5 w-5 accent-grape" />
                      <span className="text-xl">{subject.emoji}</span>
                      {subject.name}
                    </label>
                    <div className="mt-2">
                      <label className={labelClass} htmlFor={`teacher-${subject.id}`}>Teacher (optional)</label>
                      <select id={`teacher-${subject.id}`} name={`teacher_${subject.id}`} className={`${inputClass} py-2 text-sm`}>
                        <option value="">— to be assigned —</option>
                        {teachers.map((teacher) => (
                          <option key={teacher.id} value={teacher.id}>{teacher.emoji} {teacher.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-5">
                <Button type="submit" tone="grape" className="w-full text-lg">📚 Save assignments</Button>
              </div>
            </form>
          </Card>

          <section className="mt-8">
            <h2 className="mb-4 text-xl font-black text-ink">Currently assigned ({links.length})</h2>
            {links.length === 0 ? (
              <EmptyState emoji="📚" message="No subjects assigned to this class yet." />
            ) : (
              <Table>
                <thead>
                  <tr><th className={thClass}>Subject</th><th className={thClass}>Teacher</th><th className={thClass}>Action</th></tr>
                </thead>
                <tbody>
                  {links.map((link) => (
                    <tr key={link.id}>
                      <td className={tdClass}><span className="text-lg">{link.subject.emoji}</span> <span className="font-black">{link.subject.name}</span></td>
                      <td className={tdClass}>{link.teacher ? `${link.teacher.emoji} ${link.teacher.name}` : "—"}</td>
                      <td className={tdClass}>
                        <form action={removeClassSubject}>
                          <input type="hidden" name="id" value={link.id} />
                          <Button type="submit" tone="white" title="Remove subject" ariaLabel={`Remove ${link.subject?.name ?? "subject"}`}>🗑️</Button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            <div className="mt-4"><Alert kind="info">🔒 Only this school&apos;s subjects and teachers can be chosen. Score entry now uses this list.</Alert></div>
          </section>
        </>
      )}
    </>
  );
}
