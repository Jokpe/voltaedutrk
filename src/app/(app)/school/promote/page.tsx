import { Role } from "@prisma/client";
import { promoteStudents } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Alert, Button, Card, EmptyState, Field, PageHeader, inputClass, tdClass, thClass } from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { classLabel, isPromotion, nextLevel } from "@/lib/school";
import { requireScope, schoolIdFor } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function PromotePage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string }>;
}) {
  const scope = await requireScope();
  requireRoles(scope, [Role.SCHOOL_ADMIN]);
  const schoolId = schoolIdFor(scope);
  const params = await searchParams;

  const classes = await prisma.schoolClass.findMany({
    where: { schoolId },
    orderBy: { name: "asc" },
    select: { id: true, name: true, level: true },
  });
  const from = classes.find((item) => item.id === params.classId) ?? classes[0];
  const targets = from ? classes.filter((item) => item.id !== from.id && isPromotion(from.level, item.level)) : [];

  const students = from
    ? await prisma.user.findMany({
        where: { role: Role.STUDENT, schoolId, classId: from.id },
        select: { id: true, name: true, emoji: true },
        orderBy: { name: "asc" },
      })
    : [];

  return (
    <>
      <PageHeader
        emoji="🎓"
        title="Promote learners"
        subtitle="Move a class up one level — KG 1 → KG 2 → Basic → JHS → SHS."
        action={<AreaBadge compact />}
      />

      {classes.length === 0 ? (
        <Card><EmptyState emoji="🎒" message="Create classes first, then promote learners between them." /></Card>
      ) : (
        <>
          <Card tint="sunshine">
            <form method="get" className="grid gap-3 sm:max-w-md">
              <Field label="Starting class 🏫" htmlFor="promote-from">
                <select id="promote-from" name="classId" defaultValue={from.id} className={inputClass}>
                  {classes.map((item) => <option key={item.id} value={item.id}>{classLabel(item.name, item.level)}</option>)}
                </select>
              </Field>
              <Button type="submit" tone="grape">🔎 Show learners</Button>
            </form>
            <p className="mt-3 text-sm font-bold text-ink/60">
              Next level after <strong>{from.level}</strong>: {nextLevel(from.level) ?? "graduation 🎓"}
            </p>
          </Card>

          {targets.length === 0 ? (
            <div className="mt-6"><Alert kind="info">🎓 This class is at the end of the ladder or the next class has not been created yet. Create the next level in “Classes”.</Alert></div>
          ) : students.length === 0 ? (
            <div className="mt-6"><Card><EmptyState emoji="🧒" message="There are no learners in this class yet." /></Card></div>
          ) : (
            <Card tint="mint" className="mt-6">
              <h2 className="text-xl font-black text-ink">🎓 Promote from {from.name}</h2>
              <form action={promoteStudents} className="mt-5">
                <input type="hidden" name="classId" value={from.id} />
                <input type="hidden" name="year" value={new Date().getUTCFullYear()} />
                <Field label="Promote them to 🎒" htmlFor="promote-target">
                  <select id="promote-target" name="targetClassId" required className={inputClass}>
                    <option value="">Choose the next class…</option>
                    {targets.map((item) => <option key={item.id} value={item.id}>{classLabel(item.name, item.level)}</option>)}
                  </select>
                </Field>
                <div className="mt-5 overflow-x-auto rounded-3xl border-[3px] border-ink/10 bg-white">
                  <table className="w-full text-left text-sm">
                    <thead><tr><th className={thClass}>Select</th><th className={thClass}>Learner</th><th className={thClass}>Current class</th></tr></thead>
                    <tbody>
                      {students.map((student) => (
                        <tr key={student.id}>
                          <td className={tdClass}>
                            <input type="checkbox" name="studentIds" value={student.id} className="h-5 w-5 accent-mint" />
                          </td>
                          <td className={tdClass}><span className="text-lg">{student.emoji}</span> <span className="font-black">{student.name}</span></td>
                          <td className={tdClass}>{from.name}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-5">
                  <Button type="submit" tone="grape" className="w-full text-lg">🎓 Promote selected learners</Button>
                </div>
              </form>
              <p className="mt-4 text-xs font-bold text-ink/50">Tick the learners who passed; their old enrolment is closed and a new one is opened automatically.</p>
            </Card>
          )}
        </>
      )}
    </>
  );
}
