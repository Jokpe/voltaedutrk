import { Role } from "@prisma/client";
import { createAssignment, gradeSubmission, submitAssignment } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import {
  Alert, Button, Card, EmptyState, Field, PageHeader, Table, inputClass, labelClass, tdClass, thClass,
} from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { TEACHING_ROLES } from "@/lib/roles";
import { classWhere, requireScope, userWhere } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function AssignmentsPage() {
  const scope = await requireScope();
  requireRoles(scope, [...TEACHING_ROLES, Role.STUDENT, Role.PARENT]);
  const staffView = TEACHING_ROLES.includes(scope.role);

  let classOptions: { id: string; name: string }[] = [];

  if (staffView || scope.role === Role.STUDENT) {
    classOptions = await prisma.schoolClass.findMany({
      where: scope.role === Role.STUDENT ? { id: scope.classId ?? "__none__" } : classWhere(scope),
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  } else {
    const children = await prisma.user.findMany({
      where: { ...userWhere(scope), role: Role.STUDENT },
      select: { classId: true },
    });
    const childClassIds = children.map((child) => child.classId).filter((id): id is string => Boolean(id));
    classOptions = await prisma.schoolClass.findMany({
      where: { id: { in: childClassIds.length ? childClassIds : ["__none__"] } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  }
  const classIds = classOptions.map((item) => item.id);

  const [subjects, assignments] = await Promise.all([
    prisma.subject.findMany({
      where: { OR: [{ schoolId: null }, ...(scope.schoolId ? [{ schoolId: scope.schoolId }] : [])] },
      orderBy: { name: "asc" },
      select: { id: true, name: true, emoji: true },
    }),
    prisma.assignment.findMany({
      where: { classId: { in: classIds.length ? classIds : ["__none__"] } },
      include: {
        subject: { select: { name: true, emoji: true } },
        class: { select: { name: true } },
        teacher: { select: { name: true, emoji: true } },
        submissions: {
          where: staffView ? undefined : { studentId: scope.role === Role.STUDENT ? scope.id : { in: scope.childIds } },
          include: { student: { select: { name: true, emoji: true } } },
        },
      },
      orderBy: { dueDate: "asc" },
    }),
  ]);

  return (
    <>
      <PageHeader
        emoji="📌"
        title="Assignments"
        subtitle={staffView ? "Set work and grade submissions." : "Your classwork and homework."}
        action={<AreaBadge compact />}
      />

      {staffView && classIds.length > 0 && (
        <Card tint="sunshine">
          <h2 className="text-xl font-black text-ink">➕ Give an assignment</h2>
          <form action={createAssignment} className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Title" htmlFor="assignment-title">
              <input id="assignment-title" name="title" required minLength={3} placeholder="e.g. My Family Drawing" className={inputClass} />
            </Field>
            <Field label="Subject" htmlFor="assignment-subject">
              <select id="assignment-subject" name="subjectId" required className={inputClass}>
                {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.emoji} {subject.name}</option>)}
              </select>
            </Field>
            <Field label="Class" htmlFor="assignment-class">
              <select id="assignment-class" name="classId" required className={inputClass}>
                {classOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </Field>
            <Field label="Due date" htmlFor="assignment-due">
              <input id="assignment-due" name="dueDate" type="date" required defaultValue={new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)} className={inputClass} />
            </Field>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="assignment-description">Instructions</label>
              <textarea id="assignment-description" name="description" rows={3} className={inputClass} placeholder="Tell the learners what to do…" />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" tone="grape" className="w-full text-lg">📌 Post assignment</Button>
            </div>
          </form>
        </Card>
      )}

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black text-ink">
          {staffView ? "Assignments in your area" : "My assignments"} ({assignments.length})
        </h2>
        {assignments.length === 0 ? (
          <EmptyState emoji="📌" message="No assignments yet." />
        ) : (
          <div className="space-y-4">
            {assignments.map((assignment) => (
              <Card key={assignment.id} tint="white">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black text-ink">
                      {assignment.subject.emoji} {assignment.title}
                    </h3>
                    <p className="mt-1 text-sm font-semibold text-ink/60">
                      {assignment.class.name} · due {new Date(assignment.dueDate).toLocaleDateString("en-GB", {
                        day: "numeric", month: "short", year: "numeric",
                      })} · {assignment.teacher.emoji} {assignment.teacher.name}
                    </p>
                    {assignment.description && (
                      <p className="mt-3 rounded-2xl bg-cream px-4 py-3 text-sm font-semibold text-ink/75">
                        {assignment.description}
                      </p>
                    )}
                  </div>
                  <span className="rounded-full bg-sky/20 px-3 py-1.5 text-xs font-black text-ink">
                    {assignment.submissions.length} submission{assignment.submissions.length === 1 ? "" : "s"}
                  </span>
                </div>

                {scope.role === Role.STUDENT && (
                  <form action={submitAssignment} className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                    <Field label="Your answer" htmlFor={`answer-${assignment.id}`}>
                      <textarea
                        id={`answer-${assignment.id}`}
                        name="content"
                        required
                        minLength={3}
                        rows={3}
                        defaultValue={assignment.submissions[0]?.content ?? ""}
                        className={inputClass}
                        placeholder="Write your answer here…"
                      />
                    </Field>
                    <Button type="submit" tone="mint">
                      {assignment.submissions.length ? "✏️ Update" : "📤 Submit"}
                    </Button>
                    <input type="hidden" name="assignmentId" value={assignment.id} />
                  </form>
                )}

                {assignment.submissions.length > 0 && (
                  <div className="mt-5">
                    <h4 className="text-sm font-black text-ink/70">Submissions</h4>
                    <div className="mt-2 space-y-2">
                      {assignment.submissions.map((submission) => (
                        <div key={submission.id} className="rounded-2xl border-2 border-ink/10 bg-white px-4 py-3">
                          <p className="text-sm font-black text-ink">
                            {submission.student.emoji} {submission.student.name}
                            {submission.grade !== null && (
                              <span className="ml-2 rounded-full bg-grape px-2 py-0.5 text-xs text-white">{submission.grade}%</span>
                            )}
                          </p>
                          <p className="mt-1 text-sm font-semibold text-ink/70">{submission.content}</p>
                          {staffView && (
                            <form action={gradeSubmission} className="mt-3 flex items-center gap-2">
                              <input type="hidden" name="id" value={submission.id} />
                              <input type="number" name="grade" min={0} max={100} defaultValue={submission.grade ?? ""} placeholder="Mark" className={`${inputClass} max-w-28`} />
                              <Button type="submit" tone="bubblegum">Grade</Button>
                            </form>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
        <p className="mt-4">
          <Alert kind="info">
            🔒 Teachers only see assignments for classes they teach. Learners only see their own class and submissions.
          </Alert>
        </p>
      </section>
    </>
  );
}
