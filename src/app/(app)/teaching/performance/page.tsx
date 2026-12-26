import { Role, Term } from "@prisma/client";
import { AreaBadge } from "@/components/AreaBadge";
import { PerformanceChart } from "@/components/PerformanceChart";
import { Button, Card, EmptyState, Field, LinkButton, PageHeader, StatCard, Table, inputClass, tdClass, thClass } from "@/components/ui";
import { requireAtMost } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { ROLE_LEVEL } from "@/lib/roles";
import { classWhere, requireScope } from "@/lib/scope";
import { classLabel } from "@/lib/school";

export const dynamic = "force-dynamic";
const YEAR = new Date().getUTCFullYear();

export default async function PerformancePage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; term?: string }>;
}) {
  const scope = await requireScope();
  requireAtMost(scope, ROLE_LEVEL[Role.TEACHER]);
  const params = await searchParams;
  const term = Object.values(Term).includes(params.term as Term) ? (params.term as Term) : Term.FIRST;

  const classes = await prisma.schoolClass.findMany({
    where: classWhere(scope),
    orderBy: { name: "asc" },
    select: { id: true, name: true, level: true },
  });

  if (!classes.length) {
    return (
      <>
        <PageHeader emoji="📈" title="Class performance" subtitle="Charts and trends" action={<AreaBadge compact />} />
        <Card><EmptyState emoji="🏫" message="No classes are available in your area yet." /></Card>
      </>
    );
  }

  const selected = classes.find((item) => item.id === params.classId) ?? classes[0];
  const studentFilter = {
    role: Role.STUDENT,
    classId: selected.id,
    ...(scope.schoolId ? { schoolId: scope.schoolId } : {}),
  };

  const students = await prisma.user.findMany({
    where: studentFilter,
    select: { id: true, name: true, emoji: true },
    orderBy: { name: "asc" },
  });
  const studentIds = students.map((student) => student.id);

  const [scores, attendance] = await Promise.all([
    prisma.score.findMany({
      where: { classId: selected.id, term, year: YEAR, studentId: { in: studentIds } },
      include: { subject: { select: { name: true, emoji: true } } },
    }),
    prisma.attendance.groupBy({
      by: ["status"],
      where: { classId: selected.id, studentId: { in: studentIds } },
      _count: { _all: true },
    }),
  ]);

  const subjectMap = new Map<string, { label: string; total: number; count: number }>();
  for (const score of scores) {
    const entry = subjectMap.get(score.subjectId) ?? {
      label: `${score.subject.emoji} ${score.subject.name}`,
      total: 0,
      count: 0,
    };
    entry.total += score.value;
    entry.count += 1;
    subjectMap.set(score.subjectId, entry);
  }
  const subjectRows = [...subjectMap.values()]
    .map((entry) => ({ label: entry.label, value: entry.total / entry.count }))
    .sort((a, b) => b.value - a.value);

  const learnerRows = students
    .map((student) => {
      const marks = scores.filter((score) => score.studentId === student.id).map((score) => score.value);
      return {
        id: student.id,
        label: `${student.emoji} ${student.name}`,
        value: marks.length ? marks.reduce((sum, mark) => sum + mark, 0) / marks.length : 0,
        subjects: marks.length,
      };
    })
    .sort((a, b) => b.value - a.value);

  const present = attendance.find((row) => row.status === "PRESENT")?._count._all ?? 0;
  const totalAttendance = attendance.reduce((sum, row) => sum + row._count._all, 0);
  const rate = totalAttendance ? Math.round((present / totalAttendance) * 100) : null;

  return (
    <>
      <PageHeader
        emoji="📈"
        title="Class performance"
        subtitle={`${selected.name} · ${term} term ${YEAR}`}
        action={<AreaBadge compact />}
      />

      <Card tint="mint">
        <form method="get" className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="Choose a class 🏫" htmlFor="perf-class">
            <select id="perf-class" name="classId" defaultValue={selected.id} className={inputClass}>
              {classes.map((item) => <option key={item.id} value={item.id}>{classLabel(item.name, item.level)}</option>)}
            </select>
          </Field>
          <Field label="Term" htmlFor="perf-term">
            <select id="perf-term" name="term" defaultValue={term} className={inputClass}>
              {Object.values(Term).map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </Field>
          <Button type="submit" tone="grape">🔎 Show chart</Button>
        </form>
      </Card>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard emoji="🧒" label="Learners" value={students.length} index={0} />
        <StatCard emoji="📝" label="Marks recorded" value={scores.length} index={1} />
        <StatCard emoji="✅" label="Attendance rate" value={rate === null ? "—" : `${rate}%`} index={2} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <PerformanceChart
          title="Subject averages"
          rows={subjectRows}
          emptyMessage="No subject marks recorded for this term yet."
        />
        <PerformanceChart
          title="Top learners"
          rows={learnerRows.slice(0, 6).map((row) => ({ label: row.label, value: row.value, detail: `${row.subjects} subjects` }))}
          emptyMessage="Add learners and marks to see the leaders."
        />
      </div>

      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-black text-ink">🏅 Learner standings</h2>
          <LinkButton href="/learning/results" tone="sunshine" className="text-sm">📄 Report cards</LinkButton>
        </div>
        {learnerRows.length === 0 ? (
          <Card><EmptyState emoji="🧒" message="No learners in this class yet." /></Card>
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={thClass}>#</th>
                <th className={thClass}>Learner</th>
                <th className={thClass}>Average</th>
                <th className={thClass}>Subjects marked</th>
              </tr>
            </thead>
            <tbody>
              {learnerRows.map((row, index) => (
                <tr key={row.id}>
                  <td className={tdClass}>{index + 1}</td>
                  <td className={tdClass}><span className="font-black">{row.label}</span></td>
                  <td className={tdClass}><span className="font-black text-grape">{Math.round(row.value)}%</span></td>
                  <td className={tdClass}>{row.subjects}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </section>
    </>
  );
}
