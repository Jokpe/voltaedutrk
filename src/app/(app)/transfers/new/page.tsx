import { Role } from "@prisma/client";
import { requestTransfer } from "@/app/transfer-actions";
import { AreaBadge } from "@/components/AreaBadge";
import {
  Alert, Button, Card, EmptyState, Field, LinkButton, PageHeader, inputClass,
} from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireScope, schoolIdFor } from "@/lib/scope";
import { classLabel } from "@/lib/school";
import { applyDueTransfers } from "@/lib/transfer-runner";
import {
  boundaryValue, buildApprovalPlan, describeMove, formatBoundary, upcomingBoundaries,
  type TransferSchool,
} from "@/lib/transfers";

export const dynamic = "force-dynamic";

export default async function NewTransferPage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string; toSchool?: string; q?: string }>;
}) {
  const scope = await requireScope();
  requireRoles(scope, [Role.SCHOOL_ADMIN]);
  await applyDueTransfers();
  const schoolId = schoolIdFor(scope);
  const params = await searchParams;
  const query = (params.q ?? "").trim();

  const fromSchoolRecord = await prisma.school.findUnique({
    where: { id: schoolId },
    select: {
      id: true, name: true, code: true, circuitId: true,
      circuit: {
        select: {
          name: true, districtId: true,
          district: { select: { name: true, regionId: true, region: { select: { name: true } } } },
        },
      },
    },
  });
  if (!fromSchoolRecord) throw new Error("Your school could not be found.");

  const fromSchool: TransferSchool = {
    id: fromSchoolRecord.id,
    name: fromSchoolRecord.name,
    code: fromSchoolRecord.code,
    circuitId: fromSchoolRecord.circuitId,
    districtId: fromSchoolRecord.circuit.districtId,
    regionId: fromSchoolRecord.circuit.district.regionId,
    circuitName: fromSchoolRecord.circuit.name,
    districtName: fromSchoolRecord.circuit.district.name,
    regionName: fromSchoolRecord.circuit.district.region.name,
  };

  const [students, destinations] = await Promise.all([
    prisma.user.findMany({
      where: { role: Role.STUDENT, schoolId, active: true },
      select: {
        id: true, name: true, emoji: true,
        class: { select: { id: true, name: true, level: true } },
        schoolRegistrations: {
          where: { status: "ACTIVE" },
          select: { admissionNumber: true },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
      take: 400,
    }),
    prisma.school.findMany({
      where: {
        id: { not: schoolId },
        ...(query
          ? {
              OR: [
                { name: { contains: query, mode: "insensitive" as const } },
                { code: { contains: query, mode: "insensitive" as const } },
              ],
            }
          : {}),
      },
      select: {
        id: true, name: true, code: true,
        circuit: {
          select: {
            name: true,
            district: { select: { name: true, region: { select: { name: true } } } },
          },
        },
      },
      orderBy: { name: "asc" },
      take: 30,
    }),
  ]);

  const selectedStudent = students.find((student) => student.id === params.studentId);
  const destination = destinations.find((school) => school.id === params.toSchool);

  const destinationClasses = destination
    ? await prisma.schoolClass.findMany({
        where: { schoolId: destination.id },
        select: { id: true, name: true, level: true },
        orderBy: { name: "asc" },
      })
    : [];

  const toSchool: TransferSchool | null = destination
    ? await prisma.school
        .findUnique({
          where: { id: destination.id },
          select: {
            id: true, name: true, code: true, circuitId: true,
            circuit: {
              select: {
                name: true, districtId: true,
                district: { select: { name: true, regionId: true, region: { select: { name: true } } } },
              },
            },
          },
        })
        .then((school) =>
          school
            ? {
                id: school.id,
                name: school.name,
                code: school.code,
                circuitId: school.circuitId,
                districtId: school.circuit.districtId,
                regionId: school.circuit.district.regionId,
                circuitName: school.circuit.name,
                districtName: school.circuit.district.name,
                regionName: school.circuit.district.region.name,
              }
            : null
        )
    : null;

  const boundaries = upcomingBoundaries(new Date(), 6);
  const plan = selectedStudent && toSchool ? buildApprovalPlan(fromSchool, toSchool) : [];

  return (
    <>
      <PageHeader
        emoji="🔁"
        title="New transfer request"
        subtitle={`From ${fromSchool.name}. Every record follows the learner; the old school keeps a sealed footprint.`}
        action={<AreaBadge compact />}
      />

      <div className="space-y-6">
        <Card tint="sky">
          <h2 className="text-xl font-black text-ink">1. Choose a learner 🧒</h2>
          <form method="get" className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <Field label="Learner in your school" htmlFor="transfer-student">
              <select id="transfer-student" name="studentId" defaultValue={selectedStudent?.id ?? ""} className={inputClass} required>
                <option value="">Choose a learner...</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.emoji} {student.name}
                    {student.class ? ` - ${student.class.name}` : ""}
                    {student.schoolRegistrations[0] ? ` - ${student.schoolRegistrations[0].admissionNumber}` : ""}
                  </option>
                ))}
              </select>
            </Field>
            <Button type="submit" tone="grape">🔎 Show</Button>
          </form>
          {students.length === 0 && (
            <div className="mt-4"><EmptyState emoji="🧒" message="There are no active learners in your school yet." /></div>
          )}
        </Card>

        {selectedStudent && (
          <Card tint="sunshine">
            <h2 className="text-xl font-black text-ink">2. Choose the destination school 🏫</h2>
            <p className="mt-1 text-sm font-bold text-ink/60">
              Searching is nationwide: transfers may cross a circuit, a district or even a region.
            </p>
            <form method="get" className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <input type="hidden" name="studentId" value={selectedStudent.id} />
              <Field label="Search by school name or code" htmlFor="transfer-school-search">
                <input
                  id="transfer-school-search"
                  name="q"
                  defaultValue={query}
                  placeholder="e.g. Hohoe, Keta, JMS-001"
                  className={inputClass}
                />
              </Field>
              <Button type="submit" tone="grape">🔎 Search schools</Button>
            </form>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {destinations.map((school) => (
                <div
                  key={school.id}
                  className={`rounded-2xl border-[3px] bg-white p-4 ${destination?.id === school.id ? "border-grape" : "border-ink/10"}`}
                >
                  <p className="font-black text-ink">{school.name}</p>
                  <p className="text-xs font-bold text-ink/50">{school.code}</p>
                  <p className="mt-1 text-sm font-semibold text-ink/70">
                    {school.circuit.name} - {school.circuit.district.name} - {school.circuit.district.region.name}
                  </p>
                  <LinkButton
                    href={`/transfers/new?studentId=${selectedStudent.id}&toSchool=${school.id}${query ? `&q=${encodeURIComponent(query)}` : ""}`}
                    tone={destination?.id === school.id ? "grape" : "white"}
                    className="mt-3 min-h-9 px-3 py-1 text-sm"
                  >
                    {destination?.id === school.id ? "✅ Selected" : "Choose this school"}
                  </LinkButton>
                </div>
              ))}
              {destinations.length === 0 && (
                <div className="sm:col-span-2">
                  <EmptyState emoji="🔎" message="No other school matches that search. Try a shorter name." />
                </div>
              )}
            </div>
          </Card>
        )}

        {selectedStudent && toSchool && (
          <Card tint="mint">
            <h2 className="text-xl font-black text-ink">3. Class, date and reason 🗓️</h2>
            <p className="mt-2 text-sm font-bold text-ink/70">
              {describeMove(fromSchool, toSchool)}
            </p>

            {destinationClasses.length === 0 ? (
              <div className="mt-4">
                <Alert kind="error">That school has no classes yet. Ask its headteacher to create a class first.</Alert>
              </div>
            ) : (
              <form action={requestTransfer} className="mt-5 grid gap-4">
                <input type="hidden" name="studentId" value={selectedStudent.id} />
                <input type="hidden" name="toSchoolId" value={toSchool.id} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Destination class 🎒" htmlFor="transfer-class">
                    <select id="transfer-class" name="toClassId" required className={inputClass}>
                      <option value="">Choose a class...</option>
                      {destinationClasses.map((item) => (
                        <option key={item.id} value={item.id}>{classLabel(item.name, item.level)}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Effective at a term / year boundary 🗓️" htmlFor="transfer-date">
                    <select id="transfer-date" name="effectiveDate" required className={inputClass}>
                      {boundaries.map((date) => (
                        <option key={boundaryValue(date)} value={boundaryValue(date)}>
                          {formatBoundary(date)}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label="Reason for the move 📝" htmlFor="transfer-reason">
                  <textarea
                    id="transfer-reason"
                    name="reason"
                    required
                    minLength={5}
                    maxLength={600}
                    rows={3}
                    className={inputClass}
                    placeholder="e.g. Family is relocating to Hohoe; guardian requested a place at the new school."
                  />
                </Field>
                <Button type="submit" tone="grape" className="w-full text-lg">📨 Send for approval</Button>
              </form>
            )}

            <div className="mt-6 rounded-2xl border-[3px] border-ink/10 bg-white p-4">
              <p className="text-sm font-black text-ink/70">Approval matrix for this move</p>
              <ol className="mt-3 space-y-2">
                {plan.map((stage) => (
                  <li key={stage.stage} className="flex gap-2 text-sm font-semibold text-ink/80">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-grape text-xs font-black text-white">
                      {stage.stage + 1}
                    </span>
                    {stage.title}
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs font-bold text-ink/50">
                Approvals can be collected early, but the learner only moves at the selected term/year boundary. The
                releasing school then keeps a read-only archive forever.
              </p>
            </div>
          </Card>
        )}
      </div>
    </>
  );
}
