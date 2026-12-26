import { AttendanceStatus, Role } from "@prisma/client";
import { markAllAttendance, markAttendance, saveAttendance } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Button, Card, EmptyState, Field, PageHeader, StatCard, Table, inputClass, tdClass, thClass } from "@/components/ui";
import { requireAtMost } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { ROLE_LEVEL } from "@/lib/roles";
import { classWhere, requireScope } from "@/lib/scope";
import { classLabel } from "@/lib/school";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<AttendanceStatus, string> = {
  PRESENT: "✅ Present",
  ABSENT: "❌ Absent",
  LATE: "⏰ Late",
  EXCUSED: "📝 Excused",
};

const QUICK: { status: AttendanceStatus; emoji: string; tone: "mint" | "bubblegum" | "sunshine" }[] = [
  { status: AttendanceStatus.PRESENT, emoji: "✅", tone: "mint" },
  { status: AttendanceStatus.ABSENT, emoji: "❌", tone: "bubblegum" },
  { status: AttendanceStatus.LATE, emoji: "⏰", tone: "sunshine" },
];

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; date?: string }>;
}) {
  const scope = await requireScope();
  requireAtMost(scope, ROLE_LEVEL[Role.TEACHER]);
  const params = await searchParams;

  const classes = await prisma.schoolClass.findMany({
    where: classWhere(scope),
    orderBy: { name: "asc" },
    select: { id: true, name: true, level: true },
  });

  if (!classes.length) {
    return (
      <>
        <PageHeader emoji="✅" title="Attendance" subtitle="Daily class register" action={<AreaBadge compact />} />
        <Card><EmptyState emoji="🏫" message="No classes are available in your area yet." /></Card>
      </>
    );
  }

  const selectedClass = classes.find((item) => item.id === params.classId) ?? classes[0];
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "") ? params.date! : new Date().toISOString().slice(0, 10);

  const students = await prisma.user.findMany({
    where: {
      role: Role.STUDENT,
      classId: selectedClass.id,
      ...(scope.schoolId ? { schoolId: scope.schoolId } : {}),
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, emoji: true },
  });
  const records = await prisma.attendance.findMany({
    where: { classId: selectedClass.id, date: new Date(`${date}T00:00:00.000Z`) },
    select: { studentId: true, status: true, note: true },
  });
  const recordMap = new Map(records.map((record) => [record.studentId, record]));
  const present = records.filter((record) => record.status === AttendanceStatus.PRESENT).length;

  return (
    <>
      <PageHeader emoji="✅" title="Attendance" subtitle={`${selectedClass.name} · ${date}`} action={<AreaBadge compact />} />

      <div className="space-y-6">
        <Card tint="mint">
          <form method="get" className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Choose a class 🏫" htmlFor="attendance-class">
              <select id="attendance-class" name="classId" defaultValue={selectedClass.id} className={inputClass}>
                {classes.map((item) => <option key={item.id} value={item.id}>{classLabel(item.name, item.level)}</option>)}
              </select>
            </Field>
            <Field label="Date 📅" htmlFor="attendance-date">
              <input id="attendance-date" name="date" type="date" defaultValue={date} className={inputClass} />
            </Field>
            <Button type="submit" tone="grape">🔎 Show register</Button>
          </form>
        </Card>

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard emoji="🏫" label="Class" value={selectedClass.name} index={0} />
          <StatCard emoji="🧒" label="Learners" value={students.length} index={1} />
          <StatCard emoji="✅" label="Present so far" value={`${present}/${students.length}`} index={2} />
        </div>

        {students.length > 0 && (
          <Card tint="sunshine">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-ink">⚡ Whole class in one click</h2>
                <p className="text-sm font-semibold text-ink/60">Start everyone present, then tap a learner to change them.</p>
              </div>
              <form action={markAllAttendance} className="flex items-center gap-2">
                <input type="hidden" name="classId" value={selectedClass.id} />
                <input type="hidden" name="date" value={date} />
                <select name="status" defaultValue={AttendanceStatus.PRESENT} className={`${inputClass} w-36`}>
                  {Object.values(AttendanceStatus).map((status) => (
                    <option key={status} value={status}>{STATUS_LABEL[status]}</option>
                  ))}
                </select>
                <Button type="submit" tone="grape">⚡ Mark all</Button>
              </form>
            </div>
          </Card>
        )}

        {students.length === 0 ? (
          <Card><EmptyState emoji="🧒" message="There are no learners in this class yet." /></Card>
        ) : (
          <Card className="p-0 sm:p-0">
            <Table>
              <thead>
                <tr>
                  <th className={thClass}>Learner</th>
                  <th className={thClass}>Today</th>
                  <th className={thClass}>One-click mark</th>
                  <th className={thClass}>Note (optional)</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => {
                  const record = recordMap.get(student.id);
                  return (
                    <tr key={student.id}>
                      <td className={tdClass}>
                        <span className="mr-1 text-lg">{student.emoji}</span>
                        <span className="font-black">{student.name}</span>
                      </td>
                      <td className={tdClass}>
                        <span className={`rounded-full px-3 py-1 text-xs font-black ${
                          record?.status === AttendanceStatus.PRESENT ? "bg-mint/20 text-mint" :
                          record?.status === AttendanceStatus.ABSENT ? "bg-bubblegum/20 text-bubblegum" :
                          record?.status === AttendanceStatus.LATE ? "bg-sunshine/30 text-tangerine" :
                          "bg-ink/5 text-ink/50"
                        }`}>
                          {record ? STATUS_LABEL[record.status] : "— not marked —"}
                        </span>
                      </td>
                      <td className={tdClass}>
                        <div className="flex flex-wrap gap-2">
                          {QUICK.map((item) => (
                            <form key={item.status} action={markAttendance}>
                              <input type="hidden" name="studentId" value={student.id} />
                              <input type="hidden" name="classId" value={selectedClass.id} />
                              <input type="hidden" name="date" value={date} />
                              <input type="hidden" name="status" value={item.status} />
                              <Button
                                type="submit"
                                tone={record?.status === item.status ? item.tone : "white"}
                                className="min-h-10 px-3 py-1.5 text-sm"
                                title={`Mark ${student.name} ${item.status.toLowerCase()}`}
                              >
                                {item.emoji}
                              </Button>
                            </form>
                          ))}
                        </div>
                      </td>
                      <td className={tdClass}>
                        <form action={saveAttendance} className="flex flex-wrap items-center gap-2">
                          <input type="hidden" name="studentId" value={student.id} />
                          <input type="hidden" name="classId" value={selectedClass.id} />
                          <input type="hidden" name="date" value={date} />
                          <select name="status" defaultValue={record?.status ?? AttendanceStatus.PRESENT} className={`${inputClass} w-32 py-2`}>
                            {Object.values(AttendanceStatus).map((status) => (
                              <option key={status} value={status}>{STATUS_LABEL[status]}</option>
                            ))}
                          </select>
                          <input name="note" defaultValue={record?.note ?? ""} placeholder="Optional note" className={`${inputClass} w-36 py-2`} />
                          <Button type="submit" tone="mint" className="min-h-10 px-3 py-1.5 text-sm">💾</Button>
                        </form>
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
