import { Role } from "@prisma/client";
import { createUser } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import {
  Alert, Button, Card, EmptyState, Field, LinkButton, PageHeader, StatCard, Table,
  inputClass, tdClass, thClass,
} from "@/components/ui";
import { getAreaLabel } from "@/lib/area";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireScope, schoolIdFor } from "@/lib/scope";
import { classLabel } from "@/lib/school";

export const dynamic = "force-dynamic";

export default async function SchoolPage() {
  const scope = await requireScope();
  requireRoles(scope, [Role.SCHOOL_ADMIN]);
  const schoolId = schoolIdFor(scope);
  const areaLabel = await getAreaLabel(scope);

  const [school, teachers, students, classes, assignments] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      include: {
        circuit: { select: { name: true, district: { select: { name: true, region: { select: { name: true } } } } } },
      },
    }),
    prisma.user.findMany({
      where: { role: Role.TEACHER, schoolId },
      select: { id: true, name: true, email: true, emoji: true, active: true, teacherClasses: { select: { classId: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: { role: Role.STUDENT, schoolId },
      select: { id: true, name: true, email: true, emoji: true, class: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.schoolClass.findMany({ where: { schoolId }, select: { id: true, name: true, level: true }, orderBy: { name: "asc" } }),
    prisma.classSubject.count({ where: { class: { schoolId } } }),
  ]);

  return (
    <>
      <PageHeader
        emoji="🏫"
        title="School desk"
        subtitle={`${school?.name ?? "My school"} - ${areaLabel}`}
        action={<AreaBadge compact />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard emoji="👩‍🏫" label="Teachers" value={teachers.length} index={0} />
        <StatCard emoji="🧒" label="Learners" value={students.length} index={1} />
        <StatCard emoji="🎒" label="Classes" value={classes.length} index={2} />
        <StatCard emoji="📚" label="Subject assignments" value={assignments} index={3} />
      </div>

      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card tint="sunshine">
          <h2 className="text-xl font-black text-ink">👩‍🏫 Add a teacher</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">They join this school automatically and can be assigned to classes.</p>
          <form action={createUser} className="mt-5 grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="role" value={Role.TEACHER} />
            <Field label="Full name" htmlFor="teacher-name">
              <input id="teacher-name" name="name" required minLength={2} placeholder="e.g. Miss Davi Fekpe" className={inputClass} />
            </Field>
            <Field label="Email" htmlFor="teacher-email">
              <input id="teacher-email" name="email" type="email" required placeholder="teacher@jokpe-edu.gov.gh" className={inputClass} />
            </Field>
            <Field label="Temporary password" htmlFor="teacher-password">
              <input id="teacher-password" name="password" type="text" required minLength={8} defaultValue="Volta123!" className={inputClass} />
            </Field>
            <Field label="Emoji avatar" htmlFor="teacher-emoji">
              <input id="teacher-emoji" name="emoji" defaultValue="👩‍🏫" maxLength={8} className={inputClass} />
            </Field>
            <div className="sm:col-span-2">
              <p className="mb-1.5 text-sm font-extrabold text-ink/80">Classes they teach</p>
              <div className="flex flex-wrap gap-2">
                {classes.map((item) => (
                  <label key={item.id} className="cursor-pointer rounded-2xl border-2 border-ink/10 bg-white px-3 py-2 text-sm font-bold">
                    <input type="checkbox" name="classIds" value={item.id} className="mr-1 accent-grape" />
                    {item.name}
                  </label>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" tone="grape" className="w-full text-lg">👩‍🏫 Add teacher</Button>
            </div>
          </form>
        </Card>

        <Card tint="mint">
          <h2 className="text-xl font-black text-ink">🧒 Add a learner</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">Learners are placed in a class and enrolled automatically.</p>
          <form action={createUser} className="mt-5 grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="role" value={Role.STUDENT} />
            <Field label="Full name" htmlFor="student-name">
              <input id="student-name" name="name" required minLength={2} placeholder="e.g. Adjoa Dzifa" className={inputClass} />
            </Field>
            <Field label="Email" htmlFor="student-email">
              <input id="student-email" name="email" type="email" required placeholder="student@jokpe-edu.gov.gh" className={inputClass} />
            </Field>
            <Field label="Temporary password" htmlFor="student-password">
              <input id="student-password" name="password" type="text" required minLength={8} defaultValue="Volta123!" className={inputClass} />
            </Field>
            <Field label="Class 🎒" htmlFor="student-class">
              <select id="student-class" name="classId" required className={inputClass}>
                <option value="">Choose a class...</option>
                {classes.map((item) => <option key={item.id} value={item.id}>{classLabel(item.name, item.level)}</option>)}
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" tone="grape" className="w-full text-lg">🧒 Add learner</Button>
            </div>
          </form>
        </Card>
      </section>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black text-ink sm:text-2xl">🚀 School tools</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <LinkButton href="/manage/classes" tone="sky" className="h-full flex-col gap-1 py-5 text-center">
            <span className="text-3xl">🎒</span><span className="text-sm">Create classes</span>
          </LinkButton>
          <LinkButton href="/school/subjects" tone="grape" className="h-full flex-col gap-1 py-5 text-center">
            <span className="text-3xl">📚</span><span className="text-sm">Assign subjects</span>
          </LinkButton>
          <LinkButton href="/school/promote" tone="sunshine" className="h-full flex-col gap-1 py-5 text-center">
            <span className="text-3xl">🎓</span><span className="text-sm">Promote learners</span>
          </LinkButton>
          <LinkButton href="/school/timetable" tone="mint" className="h-full flex-col gap-1 py-5 text-center">
            <span className="text-3xl">🗓️</span><span className="text-sm">Build timetable</span>
          </LinkButton>
          <LinkButton href="/school/site" tone="bubblegum" className="h-full flex-col gap-1 py-5 text-center">
            <span className="text-3xl">🌐</span><span className="text-sm">My public website</span>
          </LinkButton>
        </div>
      </section>

      <section className="mt-9">
        <h2 className="mb-4 text-xl font-black text-ink">👩‍🏫 Teachers ({teachers.length})</h2>
        {teachers.length === 0 ? (
          <EmptyState emoji="👩‍🏫" message="No teachers yet. Add one above." />
        ) : (
          <Table>
            <thead><tr><th className={thClass}>Teacher</th><th className={thClass}>Email</th><th className={thClass}>Classes</th><th className={thClass}>Status</th></tr></thead>
            <tbody>
              {teachers.map((teacher) => (
                <tr key={teacher.id}>
                  <td className={tdClass}><span className="text-lg">{teacher.emoji}</span> <span className="font-black">{teacher.name}</span></td>
                  <td className={tdClass}><span className="text-xs font-bold text-ink/60">{teacher.email}</span></td>
                  <td className={tdClass}>{teacher.teacherClasses.length}</td>
                  <td className={tdClass}>{teacher.active ? "✅ Active" : "⛔ Suspended"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </section>

      <section className="mt-9">
        <h2 className="mb-4 text-xl font-black text-ink">🧒 Learners ({students.length})</h2>
        {students.length === 0 ? (
          <EmptyState emoji="🧒" message="No learners yet. Add one above." />
        ) : (
          <Table>
            <thead><tr><th className={thClass}>Learner</th><th className={thClass}>Email</th><th className={thClass}>Class</th></tr></thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.id}>
                  <td className={tdClass}><span className="text-lg">{student.emoji}</span> <span className="font-black">{student.name}</span></td>
                  <td className={tdClass}><span className="text-xs font-bold text-ink/60">{student.email}</span></td>
                  <td className={tdClass}>{student.class?.name ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="mt-4"><Alert kind="info">🔒 Every list on this page is filtered by your schoolId. No other school can appear here.</Alert></div>
      </section>
    </>
  );
}
