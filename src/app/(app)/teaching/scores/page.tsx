import { Role, Term } from "@prisma/client";
import { AreaBadge } from "@/components/AreaBadge";
import { ScoreEntry } from "@/components/ScoreEntry";
import { Alert, Button, Card, EmptyState, Field, LinkButton, PageHeader, StatCard, Table, inputClass, tdClass, thClass } from "@/components/ui";
import { requireAtMost } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { ROLE_LEVEL } from "@/lib/roles";
import { classWhere, requireScope } from "@/lib/scope";
import { classLabel } from "@/lib/school";

export const dynamic = "force-dynamic";
const YEAR = new Date().getUTCFullYear();

function average(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
const format = (value: number | null) => (value === null ? "—" : `${Math.round(value)}%`);

type SubjectOption = { id: string; name: string; emoji: string };

export default async function ScoresPage({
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
        <PageHeader emoji="📊" title="Scores" subtitle="Record and review class marks" action={<AreaBadge compact />} />
        <Card><EmptyState emoji="🏫" message="No classes are available in your area yet." /></Card>
      </>
    );
  }

  const selectedClass = classes.find((item) => item.id === params.classId) ?? classes[0];
  const classId = selectedClass.id;

  const [assigned, available, students] = await Promise.all([
    prisma.classSubject.findMany({
      where: { classId },
      include: { subject: { select: { id: true, name: true, emoji: true } } },
      orderBy: { subject: { name: "asc" } },
    }),
    prisma.subject.findMany({
      where: {
        OR: [{ schoolId: null }, ...(scope.schoolId ? [{ schoolId: scope.schoolId }] : [])],
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, emoji: true },
    }),
    prisma.user.findMany({
      where: {
        role: Role.STUDENT,
        classId,
        ...(scope.schoolId ? { schoolId: scope.schoolId } : {}),
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, emoji: true },
    }),
  ]);

  // Assigned subjects win; schools without assignments still see their subjects.
  const subjects: SubjectOption[] = assigned.length
    ? assigned.map((link) => link.subject)
    : available;

  const scores = await prisma.score.findMany({
    where: { classId, term, year: YEAR, studentId: { in: students.map((student) => student.id) } },
    select: { studentId: true, subjectId: true, value: true, classwork: true, exam: true },
  });
  const scoreMap = new Map(scores.map((score) => [`${score.studentId}:${score.subjectId}`, score]));

  return (
    <>
      <PageHeader
        emoji="📊"
        title="Scores"
        subtitle={`${selectedClass.name} · ${term} term ${YEAR} · classwork 30% + exam 70%`}
        action={
          <div className="flex flex-wrap gap-2">
            <LinkButton href={`/teaching/performance?classId=${classId}&term=${term}`} tone="sky" className="text-sm">
              📈 Chart
            </LinkButton>
            <AreaBadge compact />
          </div>
        }
      />

      <div className="space-y-6">
        <Card tint="sky">
          <form method="get" className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Choose a class 🏫" htmlFor="score-class">
              <select id="score-class" name="classId" defaultValue={classId} className={inputClass}>
                {classes.map((item) => <option key={item.id} value={item.id}>{classLabel(item.name, item.level)}</option>)}
              </select>
            </Field>
            <Field label="Term" htmlFor="score-term">
              <select id="score-term" name="term" defaultValue={term} className={inputClass}>
                {Object.values(Term).map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </Field>
            <Button type="submit" tone="grape">🔎 Show class</Button>
          </form>
        </Card>

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard emoji="🏫" label="Selected class" value={selectedClass.name} index={0} />
          <StatCard emoji="🧒" label="Learners" value={students.length} index={1} />
          <StatCard emoji="⭐" label="Class average" value={format(average(scores.map((score) => score.value)))} index={2} />
        </div>

        <div><Alert kind="info">🧮 Enter <strong>CW</strong> (classwork, 30%) and <strong>Exam</strong> (70%). The total is calculated for you, then checked again on the server.</Alert></div>

        {!subjects.length ? (
          <Alert kind="info">📚 No subjects assigned yet. A school admin can assign them in “Assign Subjects”.</Alert>
        ) : !students.length ? (
          <Card><EmptyState emoji="🧒" message="There are no learners in this class yet." /></Card>
        ) : (
          <Card className="p-0 sm:p-0">
            <Table>
              <thead>
                <tr>
                  <th className={thClass}>Learner</th>
                  {subjects.map((subject) => (
                    <th key={subject.id} className={thClass}>
                      {subject.emoji} {subject.name}
                      <span className="mt-1 block text-[10px] font-black text-grape">CW 30% · EXAM 70%</span>
                    </th>
                  ))}
                  <th className={thClass}>Average</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => {
                  const studentScores = subjects
                    .map((subject) => scoreMap.get(`${student.id}:${subject.id}`)?.value)
                    .filter((value): value is number => typeof value === "number");
                  return (
                    <tr key={student.id}>
                      <td className={tdClass}>
                        <span className="mr-1 text-lg">{student.emoji}</span>{student.name}
                      </td>
                      {subjects.map((subject) => {
                        const saved = scoreMap.get(`${student.id}:${subject.id}`);
                        return (
                          <td key={subject.id} className={tdClass}>
                            <ScoreEntry
                              studentId={student.id}
                              subjectId={subject.id}
                              classId={classId}
                              term={term}
                              year={YEAR}
                              classwork={saved?.classwork ?? null}
                              exam={saved?.exam ?? null}
                              label={`${student.name} ${subject.name}`}
                            />
                          </td>
                        );
                      })}
                      <td className={tdClass}>
                        <span className="inline-flex rounded-full bg-grape/10 px-3 py-1 text-sm font-black text-grape">
                          🏅 {format(average(studentScores))}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        )}
      </div>
    </>
  );
}
