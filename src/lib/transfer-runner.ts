import { createHash } from "node:crypto";
import {
  ApprovalDecision,
  Prisma,
  RegistrationStatus,
  Role,
  TransferStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  admissionPrefix,
  isScheduledTransfer,
  makeAdmissionNumber,
  startOfTodayUtc,
} from "@/lib/transfers";

type TransferWithApprovals = Prisma.TransferRequestGetPayload<{ include: { approvals: true } }>;

/**
 * The final signature. Everything below runs in one transaction: close the
 * source registration and enrolment, create the destination registration and
 * fresh student number, move the learner's geography/class, retire old logins,
 * write the append-only archive and close the request.
 *
 * This is only called at or after the effective term/year boundary, either by
 * the final approver on the boundary day or by `applyDueTransfers()`.
 */
export async function completeTransfer(
  tx: Prisma.TransactionClient,
  transfer: TransferWithApprovals,
  actorId: string,
  actorName: string,
  comment: string | null
) {
  const student = await tx.user.findUnique({
    where: { id: transfer.studentUserId },
    include: { studentProfile: true },
  });
  if (!student || student.role !== Role.STUDENT)
    throw new Error("The learner no longer exists.");
  if (student.schoolId !== transfer.fromSchoolId)
    throw new Error("This learner is no longer at the releasing school. Cancel and re-check the transfer.");
  if (student.classId !== transfer.fromClassId)
    throw new Error("This learner has changed class since the request was made. Cancel and re-check.");

  const toClass = await tx.schoolClass.findUnique({ where: { id: transfer.toClassId } });
  if (!toClass || toClass.schoolId !== transfer.toSchoolId)
    throw new Error("The destination class is no longer available.");

  const year = transfer.effectiveDate.getUTCFullYear();
  const school = await tx.school.findUnique({
    where: { id: transfer.toSchoolId },
    select: { code: true },
  });
  if (!school) throw new Error("The destination school no longer exists.");

  const sequence = await tx.schoolSequence.upsert({
    where: { schoolId_year: { schoolId: transfer.toSchoolId, year } },
    update: { value: { increment: 1 } },
    create: {
      schoolId: transfer.toSchoolId,
      year,
      prefix: admissionPrefix(school.code),
      value: 1,
    },
  });
  const admissionNumber = makeAdmissionNumber(sequence.prefix, year, sequence.value);

  const now = new Date();
  const effectiveAt = transfer.effectiveDate;

  await tx.schoolRegistration.updateMany({
    where: {
      studentUserId: student.id,
      status: RegistrationStatus.ACTIVE,
      schoolId: transfer.fromSchoolId,
    },
    data: {
      status: RegistrationStatus.TRANSFERRED,
      leftAt: effectiveAt,
      transferId: transfer.id,
    },
  });

  await tx.schoolRegistration.create({
    data: {
      studentUserId: student.id,
      schoolId: transfer.toSchoolId,
      schoolName: transfer.toSchoolName,
      admissionNumber,
      admittedAt: effectiveAt,
      status: RegistrationStatus.ACTIVE,
      transferId: transfer.id,
    },
  });

  if (student.studentProfile) {
    await tx.enrollment.updateMany({
      where: {
        studentId: student.studentProfile.id,
        active: true,
        class: { schoolId: transfer.fromSchoolId },
      },
      data: { active: false },
    });
    await tx.enrollment.upsert({
      where: {
        studentId_classId_year: {
          studentId: student.studentProfile.id,
          classId: transfer.toClassId,
          year,
        },
      },
      update: { active: true },
      create: {
        studentId: student.studentProfile.id,
        classId: transfer.toClassId,
        year,
        active: true,
        enrolledAt: effectiveAt,
      },
    });
  }

  await tx.user.update({
    where: { id: student.id },
    data: {
      regionId: transfer.toRegionId,
      districtId: transfer.toDistrictId,
      circuitId: transfer.toCircuitId,
      schoolId: transfer.toSchoolId,
      classId: transfer.toClassId,
      // Retires the learner's old 12-hour cookie so it cannot keep showing the
      // previous school or class after the move. Guardian accounts are never
      // moved: parents keep their own school and see the child through links.
      sessionVersion: { increment: 1 },
    },
  });

  const [registrations, enrollments, guardians, scores, attendance, submissions, approvals] =
    await Promise.all([
      tx.schoolRegistration.findMany({
        where: { studentUserId: student.id },
        orderBy: { admittedAt: "asc" },
      }),
      student.studentProfile
        ? tx.enrollment.findMany({
            where: { studentId: student.studentProfile.id },
            include: { class: { select: { name: true, level: true, school: { select: { name: true } } } } },
            orderBy: [{ year: "asc" }, { enrolledAt: "asc" }],
          })
        : Promise.resolve([]),
      tx.parentStudent.findMany({
        where: { studentId: student.id },
        include: { parent: { select: { id: true, name: true, email: true, phone: true } } },
      }),
      tx.score.findMany({
        where: { studentId: student.id },
        include: {
          subject: { select: { name: true, code: true } },
          class: { select: { name: true, school: { select: { name: true } } } },
        },
        orderBy: [{ year: "asc" }, { term: "asc" }],
      }),
      tx.attendance.findMany({
        where: { studentId: student.id },
        include: { class: { select: { name: true, school: { select: { name: true } } } } },
        orderBy: { date: "asc" },
      }),
      tx.submission.findMany({
        where: { studentId: student.id },
        include: { assignment: { select: { title: true, dueDate: true } } },
        orderBy: { submittedAt: "asc" },
      }),
      tx.transferApproval.findMany({ where: { transferId: transfer.id }, orderBy: { stage: "asc" } }),
    ]);

  const snapshot = {
    capturedAt: now.toISOString(),
    transfer: {
      id: transfer.id,
      status: "COMPLETED",
      reason: transfer.reason,
      effectiveDate: transfer.effectiveDate.toISOString().slice(0, 10),
      fromAdmissionNumber: transfer.fromAdmissionNumber,
      toAdmissionNumber: admissionNumber,
      fromClass: { id: transfer.fromClassId, name: transfer.fromClassName, level: transfer.fromClassLevel },
      toClass: { id: transfer.toClassId, name: transfer.toClassName, level: transfer.toClassLevel },
      requestedByName: transfer.requestedByName,
      requestedAt: transfer.createdAt.toISOString(),
    },
    learner: {
      id: student.id,
      name: student.name,
      email: student.email,
      phone: student.phone,
      emoji: student.emoji,
      indexNumber: student.studentProfile?.indexNumber ?? null,
    },
    schools: {
      from: {
        id: transfer.fromSchoolId,
        name: transfer.fromSchoolName,
        regionId: transfer.fromRegionId,
        districtId: transfer.fromDistrictId,
        circuitId: transfer.fromCircuitId,
      },
      to: {
        id: transfer.toSchoolId,
        name: transfer.toSchoolName,
        regionId: transfer.toRegionId,
        districtId: transfer.toDistrictId,
        circuitId: transfer.toCircuitId,
      },
    },
    registrations,
    enrollments,
    guardians,
    scores,
    attendance,
    submissions,
    approvals,
  };

  const snapshotHash = createHash("sha256").update(JSON.stringify(snapshot)).digest("hex");

  await tx.transferArchive.create({
    data: {
      transferId: transfer.id,
      studentUserId: student.id,
      fromSchoolId: transfer.fromSchoolId,
      toSchoolId: transfer.toSchoolId,
      snapshot: snapshot as unknown as Prisma.InputJsonValue,
      snapshotHash,
    },
  });

  await tx.transferRequest.update({
    where: { id: transfer.id },
    data: {
      status: TransferStatus.COMPLETED,
      currentStage: transfer.totalStages,
      openKey: null,
      completedAt: now,
      toAdmissionNumber: admissionNumber,
    },
  });

  await tx.auditLog.create({
    data: {
      actorId,
      actorName,
      action: "TRANSFER_COMPLETED",
      summary: `Transfer completed: ${student.name}, ${transfer.fromSchoolName} → ${transfer.toSchoolName}. New student ID ${admissionNumber}.`,
    },
  });

  return admissionNumber;
}

/**
 * Applies every fully-approved transfer whose term/year boundary has arrived.
 * Safe to call on every request: an atomic claim makes concurrent runners
 * process each request only once, and a failed transaction leaves it scheduled.
 */
async function runDueTransfers(): Promise<number> {
  const today = startOfTodayUtc();
  const candidates = await prisma.transferRequest.findMany({
    where: {
      status: TransferStatus.PENDING,
      effectiveDate: { lte: today },
    },
    include: { approvals: { orderBy: { stage: "asc" } } },
    orderBy: { effectiveDate: "asc" },
    take: 100,
  });

  let completed = 0;
  for (const candidate of candidates) {
    if (!isScheduledTransfer(candidate)) continue;
    const finalStage = candidate.approvals.find(
      (approval) =>
        approval.stage === candidate.totalStages - 1 &&
        approval.decision === ApprovalDecision.APPROVED
    );
    if (!finalStage) continue;

    const actorId = finalStage.approverId ?? candidate.requestedById ?? "system";
    const actorName = finalStage.approverName ?? candidate.requestedByName ?? "System";

    try {
      const applied = await prisma.$transaction(async (tx) => {
        // Atomic claim: only one runner can move this request past the boundary.
        const claim = await tx.transferRequest.updateMany({
          where: {
            id: candidate.id,
            status: TransferStatus.PENDING,
            currentStage: candidate.totalStages,
          },
          data: { currentStage: { increment: 1 } },
        });
        if (claim.count === 0) return false;

        const fresh = await tx.transferRequest.findUnique({
          where: { id: candidate.id },
          include: { approvals: { orderBy: { stage: "asc" } } },
        });
        if (!fresh) throw new Error(`Transfer ${candidate.id} disappeared before completion.`);
        await completeTransfer(tx, fresh, actorId, actorName, null);
        return true;
      });
      if (applied) completed += 1;
    } catch (error) {
      console.error(`[transfers] could not apply ${candidate.id} at the boundary`, error);
    }
  }

  return completed;
}

/**
 * De-duplicates the boundary check inside one server process. The app layout
 * and a transfer page can both ask in the same render; they must await the same
 * run so the page's queries happen after the move commits, never before it.
 */
let inFlight: Promise<number> | null = null;

export function applyDueTransfers(): Promise<number> {
  if (!inFlight) {
    inFlight = runDueTransfers().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}
