import { AttendanceStatus, Prisma, Role } from "@prisma/client";
import { AreaBadge } from "@/components/AreaBadge";
import { Card, EmptyState, Field, PageHeader, StatCard, Table, inputClass, tdClass, thClass } from "@/components/ui";
import { Button } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

const LABEL: Record<AttendanceStatus, string> = {
  PRESENT: "✅ Present",
  ABSENT: "❌ Absent",
  LATE: "⏰ Late",
  EXCUSED: "📝 Excused",
};

export default async function MyAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ learnerId?: string }>;
}) {
  const scope = await requireScope();
  const params = await searchParams;
  const learnerIds = scope.role === Role.STUDENT ? [scope.id] : scope.childIds;

  const learnerWhere: Prisma.UserWhereInput = {
    id: { in: learnerIds.length ? learnerIds : ["__none__"] },
    role: Role.STUDENT,
    // Parents follow the child across a transfer; their own schoolId may still
    // point at the old school, so do not filter children by it.
    ...(scope.role !== Role.PARENT && scope.schoolId ? { schoolId: scope.schoolId } : {}),
  };
  const learners = await prisma.user.findMany({
    where: learnerWhere,
    select: { id: true, name: true, emoji: true, class: { select: { name: true } } },
    orderBy: { name: "asc" },
  });

  if (!learners.length) {
    return (
      <>
        <PageHeader emoji="✅" title="My attendance" subtitle="Daily register" action={<AreaBadge compact />} />
        <Card><EmptyState emoji="📭" message="No learner is linked to this account yet." /></Card>
      </>
    );
  }

  const selected = learners.find((learner) => learner.id === params.learnerId) ?? learners[0];
  const [records, grouped] = await Promise.all([
    prisma.attendance.findMany({
      where: { studentId: selected.id },
      orderBy: { date: "desc" },
      take: 30,
      select: { id: true, date: true, status: true, note: true, class: { select: { name: true } } },
    }),
    prisma.attendance.groupBy({
      by: ["status"],
      where: { studentId: selected.id },
      _count: { _all: true },
    }),
  ]);
  const counts = Object.fromEntries(grouped.map((row) => [row.status, row._count._all])) as Partial<Record<AttendanceStatus, number>>;
  const total = grouped.reduce((sum, row) => sum + row._count._all, 0);
  const rate = total ? Math.round(((counts.PRESENT ?? 0) / total) * 100) : null;

  return (
    <>
      <PageHeader emoji="✅" title="My attendance" subtitle={`${selected.name} · ${selected.class?.name ?? "No class"}`} action={<AreaBadge compact />} />

      <div className="space-y-6">
        {learners.length > 1 && (
          <Card tint="sky">
            <form method="get" className="grid gap-3 sm:max-w-md">
              <Field label="Learner 🧒" htmlFor="att-learner">
                <select id="att-learner" name="learnerId" defaultValue={selected.id} className={inputClass}>
                  {learners.map((learner) => <option key={learner.id} value={learner.id}>{learner.emoji} {learner.name}</option>)}
                </select>
              </Field>
              <Button type="submit" tone="grape">🔎 Show register</Button>
            </form>
          </Card>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Object.values(AttendanceStatus).map((status, index) => (
            <StatCard key={status} emoji={["✅", "❌", "⏰", "📝"][index]} label={status} value={counts[status] ?? 0} index={index} />
          ))}
        </div>

        <Card tint="mint">
          <p className="text-lg font-black text-ink">
            🌟 Attendance rate: {rate === null ? "—" : `${rate}%`} across {total} school day{total === 1 ? "" : "s"}.
          </p>
          <p className="mt-1 text-sm font-semibold text-ink/60">Only your own register is shown — never another learner&apos;s.</p>
        </Card>

        <Table>
          <thead><tr><th className={thClass}>Date</th><th className={thClass}>Status</th><th className={thClass}>Class</th><th className={thClass}>Note</th></tr></thead>
          <tbody>
            {records.length === 0 ? (
              <tr><td className={tdClass} colSpan={4}><EmptyState emoji="📭" message="No attendance recorded yet." /></td></tr>
            ) : records.map((record) => (
              <tr key={record.id}>
                <td className={tdClass}>{new Date(record.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</td>
                <td className={tdClass}><span className="font-black">{LABEL[record.status]}</span></td>
                <td className={tdClass}>{record.class.name}</td>
                <td className={tdClass}>{record.note ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </>
  );
}
