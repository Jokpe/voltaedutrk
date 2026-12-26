import { Role } from "@prisma/client";
import { AreaBadge } from "@/components/AreaBadge";
import { Button, Card, EmptyState, Field, PageHeader, Table, inputClass, tdClass, thClass } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { DAYS, PERIOD_COLORS, PERIODS, classLabel } from "@/lib/school";
import { classWhere, requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function TimetablePage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string }>;
}) {
  const scope = await requireScope();
  const params = await searchParams;

  let classes: { id: string; name: string; level: string }[];
  if (scope.role === Role.PARENT) {
    // Parents reach a timetable through their linked children's classes.
    const children = await prisma.user.findMany({
      where: {
        id: { in: scope.childIds.length ? scope.childIds : ["__none__"] },
        role: Role.STUDENT,
        ...(scope.schoolId ? { schoolId: scope.schoolId } : {}),
      },
      select: { class: { select: { id: true, name: true, level: true } } },
    });
    const seen = new Set<string>();
    classes = [];
    for (const child of children) {
      const cls = child.class;
      if (cls && !seen.has(cls.id)) {
        seen.add(cls.id);
        classes.push(cls);
      }
    }
  } else {
    classes = await prisma.schoolClass.findMany({
      where: classWhere(scope),
      select: { id: true, name: true, level: true },
      orderBy: { name: "asc" },
    });
  }
  const selected = classes.find((item) => item.id === params.classId) ?? classes[0];

  if (!selected) {
    return (
      <>
        <PageHeader emoji="🗓️" title="My timetable" subtitle="Weekly class schedule" action={<AreaBadge compact />} />
        <Card><EmptyState emoji="🗓️" message="No timetable is available for your class yet." /></Card>
      </>
    );
  }

  const entries = await prisma.timetableEntry.findMany({
    where: {
      classId: selected.id,
      ...(scope.schoolId ? { schoolId: scope.schoolId } : {}),
    },
    include: {
      subject: { select: { name: true, emoji: true } },
      teacher: { select: { name: true, emoji: true } },
    },
    orderBy: [{ dayOfWeek: "asc" }, { period: "asc" }],
  });
  const slotMap = new Map(entries.map((entry) => [`${entry.dayOfWeek}:${entry.period}`, entry]));

  return (
    <>
      <PageHeader emoji="🗓️" title="My timetable" subtitle={classLabel(selected.name, selected.level)} action={<AreaBadge compact />} />

      <div className="space-y-6">
        {classes.length > 1 && (
          <Card tint="sky">
            <form method="get" className="grid gap-3 sm:max-w-md">
              <Field label="Class 🏫" htmlFor="tt-view-class">
                <select id="tt-view-class" name="classId" defaultValue={selected.id} className={inputClass}>
                  {classes.map((item) => <option key={item.id} value={item.id}>{classLabel(item.name, item.level)}</option>)}
                </select>
              </Field>
              <Button type="submit" tone="grape">🔎 Show timetable</Button>
            </form>
          </Card>
        )}

        {entries.length === 0 ? (
          <Card><EmptyState emoji="🗓️" message="Your school has not published a timetable for this class yet." /></Card>
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={thClass}>Day</th>
                {PERIODS.map((slot) => (
                  <th key={slot.period} className={thClass}>
                    P{slot.period}
                    <span className="block text-[10px] font-bold text-ink/40">{slot.startTime}</span>
                  </th>
                ))}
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
      </div>
    </>
  );
}
