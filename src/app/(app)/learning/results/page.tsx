import { AttendanceStatus, Prisma, Role, Term } from "@prisma/client";
import { AreaBadge } from "@/components/AreaBadge";
import { ReportCardPdf, type ReportRow } from "@/components/ReportCardPdf";
import { Alert, Button, Card, EmptyState, Field, PageHeader, StatCard, Table, inputClass, tdClass, thClass } from "@/components/ui";
import { getAreaLabel } from "@/lib/area";
import { prisma } from "@/lib/prisma";
import { gradeComment } from "@/lib/school";
import { requireScope, userWhere } from "@/lib/scope";

export const dynamic = "force-dynamic";
const YEAR = new Date().getUTCFullYear();

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ learnerId?: string; term?: string }>;
}) {
  const scope = await requireScope();
  const params = await searchParams;
  const term = Object.values(Term).includes(params.term as Term) ? (params.term as Term) : Term.FIRST;

  const learnerWhere: Prisma.UserWhereInput =
    scope.role === Role.STUDENT
      ? { id: scope.id, role: Role.STUDENT }
      : scope.role === Role.PARENT
        ? {
            // A guardian follows the child, not the school. After a transfer the
            // parent's own schoolId may still be the old school, so filtering by
            // it would hide the child's new results.
            id: { in: scope.childIds.length ? scope.childIds : ["__none__"] },
            role: Role.STUDENT,
          }
        : { ...userWhere(scope), role: Role.STUDENT };

  const learners = await prisma.user.findMany({
    where: learnerWhere,
    select: {
      id: true,
      name: true,
      emoji: true,
      class: { select: { name: true } },
      school: { select: { name: true } },
    },
    orderBy: { name: "asc" },
    take: 100,
  });

  if (!learners.length) {
    return (
      <>
        <PageHeader emoji="🏆" title="Results" subtitle="Report cards and progress" action={<AreaBadge compact />} />
        <Card><EmptyState emoji="📊" message="No learners are available in your area yet." /></Card>
      </>
    );
  }

  const selected = learners.find((learner) => learner.id === params.learnerId) ?? learners[0];
  const [scores, attendance, areaLabel] = await Promise.all([
    prisma.score.findMany({
      where: { studentId: selected.id, term, year: YEAR },
      include: {
        subject: { select: { name: true, emoji: true } },
        class: { select: { name: true, school: { select: { name: true } } } },
      },
      orderBy: { subject: { name: "asc" } },
    }),
    prisma.attendance.groupBy({
      by: ["status"],
      where: { studentId: selected.id },
      _count: { _all: true },
    }),
    getAreaLabel(scope),
  ]);

  const average = scores.length ? scores.reduce((sum, score) => sum + score.value, 0) / scores.length : null;
  const attendanceCounts = Object.fromEntries(
    attendance.map((item) => [item.status, item._count._all])
  ) as Partial<Record<AttendanceStatus, number>>;

  const rows: ReportRow[] = scores.map((score) => ({
    subject: score.subject.name,
    classwork: score.classwork,
    exam: score.exam,
    total: score.value,
    comment: gradeComment(score.value),
  }));

  // Label the report with where the marks were actually earned. After a
  // transfer this may be the old school/class, which is the truthful record.
  const earnedSchools = [...new Set(scores.map((score) => score.class.school.name))];
  const earnedClasses = [...new Set(scores.map((score) => score.class.name))];
  const reportSchoolName =
    earnedSchools.length === 1 ? earnedSchools[0] : selected.school?.name ?? "JOKPE EDUTRK";
  const reportClassName =
    earnedClasses.length === 1 ? earnedClasses[0] : selected.class?.name ?? "-";

  return (
    <>
      <PageHeader emoji="🏆" title="Results" subtitle={`${selected.name} - ${term} term ${YEAR}`} action={<AreaBadge compact />} />

      <div className="space-y-6">
        <Card tint="sky">
          <form method="get" className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Learner 🧒" htmlFor="results-learner">
              <select id="results-learner" name="learnerId" defaultValue={selected.id} className={inputClass}>
                {learners.map((learner) => (
                  <option key={learner.id} value={learner.id}>{learner.emoji} {learner.name}{learner.class ? ` - ${learner.class.name}` : ""}</option>
                ))}
              </select>
            </Field>
            <Field label="Term" htmlFor="results-term">
              <select id="results-term" name="term" defaultValue={term} className={inputClass}>
                {Object.values(Term).map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </Field>
            <Button type="submit" tone="grape">🔎 Show report</Button>
          </form>
        </Card>

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard emoji="⭐" label="Average" value={average === null ? "-" : `${average.toFixed(1)}%`} index={0} />
          <StatCard emoji="📝" label="Subjects recorded" value={scores.length} index={1} />
          <StatCard emoji="✅" label="Days present" value={attendanceCounts.PRESENT ?? 0} index={2} />
        </div>

        <Card tint="sunshine">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-black text-ink">📄 Report card - {selected.name}</h2>
            {scores.length > 0 && (
              <ReportCardPdf
                report={{
                  studentName: selected.name,
                  className: reportClassName,
                  schoolName: reportSchoolName,
                  areaLabel,
                  term,
                  year: YEAR,
                  rows,
                  average,
                  attendance: {
                    present: attendanceCounts.PRESENT ?? 0,
                    absent: attendanceCounts.ABSENT ?? 0,
                    late: attendanceCounts.LATE ?? 0,
                    excused: attendanceCounts.EXCUSED ?? 0,
                  },
                }}
              />
            )}
          </div>
          {scores.length === 0 ? (
            <div className="mt-4"><EmptyState emoji="📊" message="No results published for this term yet." /></div>
          ) : (
            <div className="mt-5">
              <Table>
                <thead>
                  <tr>
                    <th className={thClass}>Subject</th>
                    <th className={thClass}>Earned in</th>
                    <th className={thClass}>CW (30%)</th>
                    <th className={thClass}>Exam (70%)</th>
                    <th className={thClass}>Total</th>
                    <th className={thClass}>Comment</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={`${row.subject}-${index}`}>
                      <td className={tdClass}><span className="font-black">{scores[index].subject.emoji} {row.subject}</span></td>
                      <td className={tdClass}>
                        <span className="text-xs font-bold text-ink/60">
                          {scores[index].class.name} - {scores[index].class.school.name}
                        </span>
                      </td>
                      <td className={tdClass}>{row.classwork ?? "-"}</td>
                      <td className={tdClass}>{row.exam ?? "-"}</td>
                      <td className={tdClass}>
                        <span className={`rounded-full px-3 py-1 text-sm font-black ${row.total >= 50 ? "bg-mint/20 text-mint" : "bg-tangerine/20 text-tangerine"}`}>
                          {row.total}%
                        </span>
                      </td>
                      <td className={tdClass}>{row.comment}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card>

        <Card tint="mint">
          <h2 className="text-xl font-black text-ink">✅ Attendance summary</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Object.values(AttendanceStatus).map((status) => (
              <div key={status} className="rounded-2xl border-[3px] border-ink/10 bg-white px-4 py-3 text-center">
                <p className="text-xs font-black text-ink/60">{status}</p>
                <p className="text-2xl font-black text-ink">{attendanceCounts[status] ?? 0}</p>
              </div>
            ))}
          </div>
          <div className="mt-4"><Alert kind="info">🔒 Results follow the learner across a transfer and show the class and school where each mark was earned.</Alert></div>
        </Card>
      </div>
    </>
  );
}
