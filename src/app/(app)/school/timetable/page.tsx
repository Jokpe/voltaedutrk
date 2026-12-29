import { Role } from "@prisma/client";
import { createTimetableEntry, deleteTimetableEntry } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Alert, Button, Card, EmptyState, Field, PageHeader, Table, inputClass, tdClass, thClass } from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { DAYS, PERIOD_COLORS, PERIODS, classLabel } from "@/lib/school";
import { requireScope, schoolIdFor } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function SchoolTimetablePage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string }>;
}) {
  const scope = await requireScope();
  requireRoles(scope, [Role.SCHOOL_ADMIN]);
  const schoolId = schoolIdFor(scope);
  const params = await searchParams;

  const [classes, subjects, teachers] = await Promise.all([
    prisma.schoolClass.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.subject.findMany({ where: { OR: [{ schoolId: null }, { schoolId }] }, orderBy: { name: "asc" } }),
    prisma.user.findMany({
      where: { role: Role.TEACHER, schoolId, active: true },
      select: { id: true, name: true, emoji: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const selected = classes.find((item) => item.id === params.classId) ?? classes[0];
  const entries = selected
    ? await prisma.timetableEntry.findMany({
        where: { classId: selected.id, schoolId },
        include: {
          subject: { select: { name: true, emoji: true } },
          teacher: { select: { name: true, emoji: true } },
        },
        orderBy: [{ dayOfWeek: "asc" }, { period: "asc" }],
      })
    : [];
  const slotMap = new Map(entries.map((entry) => [`${entry.dayOfWeek}:${entry.period}`, entry]));

  return (
    <>
      <PageHeader
        emoji="🗓️"
        title="Build timetable"
        subtitle="One weekly lesson at a time — learners see their own timetable instantly."
        action={<AreaBadge compact />}
      />

      {classes.length === 0 ? (
        <Card><EmptyState emoji="🎒" message="Create a class first, then build its timetable." /></Card>
      ) : (
        <>
          <Card tint="sky">
            <form method="get" className="grid gap-3 sm:max-w-md">
              <Field label="Choose a class 🏫" htmlFor="tt-class">
                <select id="tt-class" name="classId" defaultValue={selected.id} className={inputClass}>
                  {classes.map((item) => <option key={item.id} value={item.id}>{classLabel(item.name, item.level)}</option>)}
                </select>
              </Field>
              <Button type="submit" tone="grape">🔎 Show timetable</Button>
            </form>
          </Card>

          <Card tint="mint" className="mt-6">
            <h2 className="text-xl font-black text-ink">➕ Add a lesson to {selected.name}</h2>
            <form action={createTimetableEntry} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <input type="hidden" name="classId" value={selected.id} />
              <Field label="Day 📅" htmlFor="tt-day">
                <select id="tt-day" name="dayOfWeek" required className={inputClass}>
                  {DAYS.map((day, index) => <option key={day} value={index + 1}>{day}</option>)}
                </select>
              </Field>
              <Field label="Period ⏰" htmlFor="tt-period">
                <select id="tt-period" name="period" required className={inputClass}>
                  {PERIODS.map((slot) => <option key={slot.period} value={slot.period}>Period {slot.period} · {slot.startTime}–{slot.endTime}</option>)}
                </select>
              </Field>
              <Field label="Subject 📘" htmlFor="tt-subject">
                <select id="tt-subject" name="subjectId" required className={inputClass}>
                  {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.emoji} {subject.name}</option>)}
                </select>
              </Field>
              <Field label="Teacher 👩‍🏫 (optional)" htmlFor="tt-teacher">
                <select id="tt-teacher" name="teacherId" className={inputClass}>
                  <option value="">— none —</option>
                  {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.emoji} {teacher.name}</option>)}
                </select>
              </Field>
              <div className="sm:col-span-2 lg:col-span-4">
                <Button type="submit" tone="grape" className="w-full text-lg">🗓️ Save lesson</Button>
              </div>
            </form>
          </Card>

          <section className="mt-8">
            <h2 className="mb-4 text-xl font-black text-ink">Weekly grid ({entries.length} lessons)</h2>
            {entries.length === 0 ? (
              <EmptyState emoji="🗓️" message="No lessons yet. Add the first one above!" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th className={thClass}>Day</th>
                    {PERIODS.map((slot) => <th key={slot.period} className={thClass}>P{slot.period}<span className="block text-[10px] font-bold text-ink/40">{slot.startTime}</span></th>)}
                  </tr>
                </thead>
                <tbody>
                  {DAYS.map((day, dayIndex) => (
                    <tr key={day}>
                      <td className={tdClass}><span className="font-black">{day}</span></td>
                      {PERIODS.map((slot) => {
                        const entry = slotMap.get(`${dayIndex + 1}:${slot.period}`);
                        return (
                          <td key={slot.period} className={tdClass}>
                            {entry ? (
                              <div className={`rounded-2xl border-2 border-ink/10 px-2 py-2 ${PERIOD_COLORS[(slot.period - 1) % PERIOD_COLORS.length]}`}>
                                <p className="text-xs font-black">{entry.subject.emoji} {entry.subject.name}</p>
                                <p className="mt-1 text-[10px] font-bold opacity-80">{entry.teacher ? `${entry.teacher.emoji} ${entry.teacher.name}` : "—"}</p>
                                <form action={deleteTimetableEntry} className="mt-1">
                                  <input type="hidden" name="id" value={entry.id} />
                                  <Button type="submit" tone="white" ariaLabel="Delete timetable entry" className="min-h-7 px-2 py-1 text-[10px]">🗑️</Button>
                                </form>
                              </div>
                            ) : <span className="text-xs font-bold text-ink/25">—</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            <div className="mt-4"><Alert kind="info">🔒 Timetable rows carry both classId and schoolId, so another school can never see them.</Alert></div>
          </section>
        </>
      )}
    </>
  );
}
