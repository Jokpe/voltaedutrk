"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  ApprovalDecision,
  Prisma,
  RegistrationStatus,
  Role,
  TransferStatus,
} from "@prisma/client";
import { z } from "zod";
import { assertRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { getOptionalScope, type Scope } from "@/lib/scope";
import { getAreaSuspension } from "@/lib/suspension";
import { completeTransfer } from "@/lib/transfer-runner";
import {
  buildApprovalPlan,
  canDecide,
  decidedApproverIds,
  isTermBoundary,
  planFromApprovals,
  startOfTodayUtc,
  type TransferActor,
  type TransferSchool,
  TRANSFER_REASON_MAX,
} from "@/lib/transfers";

async function begin(): Promise<Scope> {
  const scope = await getOptionalScope();
  if (!scope) redirect("/login");
  if (await getAreaSuspension(scope.id)) redirect("/suspended");
  return scope;
}

async function audit(scope: Scope, action: string, summary: string) {
  await prisma.auditLog.create({
    data: { actorId: scope.id, actorName: scope.name, action, summary },
  });
}

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function refreshTransfers() {
  for (const path of [
    "/dashboard",
    "/transfers",
    "/manage/users",
    "/manage/schools",
    "/learning/results",
    "/learning/attendance",
    "/teaching/scores",
    "/teaching/attendance",
    "/audit",
    "/school/promote",
  ]) {
    revalidatePath(path);
  }
}

function toActor(scope: Scope): TransferActor {
  return {
    id: scope.id,
    name: scope.name,
    role: scope.role,
    regionId: scope.regionId,
    districtId: scope.districtId,
    circuitId: scope.circuitId,
    schoolId: scope.schoolId,
  };
}

async function loadSchoolChain(id: string): Promise<TransferSchool> {
  const school = await prisma.school.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      code: true,
      circuitId: true,
      circuit: {
        select: {
          name: true,
          districtId: true,
          district: {
            select: { name: true, regionId: true, region: { select: { name: true } } },
          },
        },
      },
    },
  });
  if (!school) throw new Error("That school could not be found.");
  return {
    id: school.id,
    name: school.name,
    code: school.code,
    circuitId: school.circuitId,
    districtId: school.circuit.districtId,
    regionId: school.circuit.district.regionId,
    circuitName: school.circuit.name,
    districtName: school.circuit.district.name,
    regionName: school.circuit.district.region.name,
  };
}

function boundaryDate(value: string): Date {
  const raw = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(value);
  return new Date(`${raw}T00:00:00.000Z`);
}

/** The learner's live school-scoped number, creating a legacy row if needed. */
async function currentRegistration(
  tx: Prisma.TransactionClient,
  studentUserId: string
) {
  const active = await tx.schoolRegistration.findFirst({
    where: { studentUserId, status: RegistrationStatus.ACTIVE },
    orderBy: { admittedAt: "desc" },
  });
  if (active) return active;

  const [student, school] = await Promise.all([
    tx.student.findUnique({ where: { userId: studentUserId }, select: { indexNumber: true } }),
    tx.user.findUnique({ where: { id: studentUserId }, select: { school: { select: { id: true, name: true } } } }),
  ]);
  if (!school?.school) throw new Error("This learner is not attached to a school.");
  return tx.schoolRegistration.create({
    data: {
      studentUserId,
      schoolId: school.school.id,
      schoolName: school.school.name,
      admissionNumber:
        student?.indexNumber?.trim() || `LEGACY-${studentUserId.slice(-8).toUpperCase()}`,
      status: RegistrationStatus.ACTIVE,
    },
  });
}

/**
 * Source School Admin opens a transfer. All records stay attached to the
 * learner; only the school registration changes when the matrix completes.
 */
export async function requestTransfer(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [Role.SCHOOL_ADMIN]);
  if (!scope.schoolId) throw new Error("You are not attached to a school.");

  const studentId = z.string().min(1).parse(text(formData, "studentId"));
  const toSchoolId = z.string().min(1).parse(text(formData, "toSchoolId"));
  const toClassId = z.string().min(1).parse(text(formData, "toClassId"));
  const effectiveDate = boundaryDate(text(formData, "effectiveDate"));
  const reason = z
    .string()
    .min(5, "Please give a short reason for the move.")
    .max(TRANSFER_REASON_MAX)
    .parse(text(formData, "reason"));

  if (!isTermBoundary(effectiveDate))
    throw new Error("Transfers take effect at a term or year boundary (1 September, 1 January or 1 April).");
  if (effectiveDate.getTime() < startOfTodayUtc().getTime())
    throw new Error("Choose an upcoming term or year boundary.");

  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      name: true,
      role: true,
      schoolId: true,
      classId: true,
      class: { select: { id: true, name: true, level: true } },
    },
  });
  if (!student || student.role !== Role.STUDENT)
    throw new Error("That learner could not be found.");
  if (student.schoolId !== scope.schoolId)
    throw new Error("🚫 You can only transfer learners from your own school.");
  if (!student.classId || !student.class)
    throw new Error("This learner has no current class. Add them to a class first.");
  if (student.schoolId === toSchoolId)
    throw new Error("The destination must be a different school. Use the promotion tool to move classes inside one school.");

  const [fromSchool, toSchool] = await Promise.all([
    loadSchoolChain(student.schoolId),
    loadSchoolChain(toSchoolId),
  ]);

  const toClass = await prisma.schoolClass.findUnique({
    where: { id: toClassId },
    select: { id: true, name: true, level: true, schoolId: true },
  });
  if (!toClass || toClass.schoolId !== toSchool.id)
    throw new Error("Choose a class that belongs to the destination school.");

  if (await prisma.transferRequest.findUnique({ where: { openKey: student.id }, select: { id: true } }))
    throw new Error("This learner already has an open transfer. Finish or cancel it first.");

  const plan = buildApprovalPlan(fromSchool, toSchool);

  const request = await prisma.$transaction(async (tx) => {
    const registration = await currentRegistration(tx, student.id);
    const created = await tx.transferRequest.create({
      data: {
        studentUserId: student.id,
        studentName: student.name,
        fromSchoolId: fromSchool.id,
        fromSchoolName: fromSchool.name,
        fromRegionId: fromSchool.regionId,
        fromDistrictId: fromSchool.districtId,
        fromCircuitId: fromSchool.circuitId,
        fromClassId: student.class!.id,
        fromClassName: student.class!.name,
        fromClassLevel: student.class!.level,
        fromAdmissionNumber: registration.admissionNumber,
        toSchoolId: toSchool.id,
        toSchoolName: toSchool.name,
        toRegionId: toSchool.regionId,
        toDistrictId: toSchool.districtId,
        toCircuitId: toSchool.circuitId,
        toClassId: toClass.id,
        toClassName: toClass.name,
        toClassLevel: toClass.level,
        reason,
        effectiveDate,
        totalStages: plan.length,
        openKey: student.id,
        requestedById: scope.id,
        requestedByName: scope.name,
      },
    });
    await tx.transferApproval.createMany({
      data: plan.map((stage) => ({
        transferId: created.id,
        stage: stage.stage,
        role: stage.role,
        level: stage.level,
        title: stage.title,
        side: stage.side,
        scopeId: stage.scopeId,
      })),
    });
    return created;
  });

  await audit(
    scope,
    "TRANSFER_REQUESTED",
    `Transfer requested: ${student.name}, ${fromSchool.name} → ${toSchool.name} (${toClass.name}), effective ${effectiveDate.toISOString().slice(0, 10)}`
  );
  refreshTransfers();
  redirect(`/transfers/${request.id}`);
}

type TransferWithApprovals = Prisma.TransferRequestGetPayload<{ include: { approvals: true } }>;

function planFor(transfer: TransferWithApprovals) {
  return planFromApprovals(transfer.approvals);
}

/** Approve or reject the stage that is waiting right now. */
export async function decideTransfer(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [
    Role.SUPER_ADMIN,
    Role.REGION_ADMIN,
    Role.DISTRICT_ADMIN,
    Role.CIRCUIT_ADMIN,
    Role.SCHOOL_ADMIN,
  ]);

  const id = z.string().min(1).parse(text(formData, "id"));
  const decision = z.enum(["approve", "reject"]).parse(text(formData, "decision"));
  const comment = text(formData, "comment").slice(0, 400) || null;

  const transfer = await prisma.transferRequest.findUnique({
    where: { id },
    include: { approvals: { orderBy: { stage: "asc" } } },
  });
  if (!transfer) throw new Error("Transfer request not found.");
  if (transfer.status !== TransferStatus.PENDING)
    throw new Error("This request is no longer open.");

  const plan = planFor(transfer);
  const actor = toActor(scope);
  if (
    !canDecide(plan, transfer.currentStage, decidedApproverIds(transfer.approvals), actor)
  ) {
    throw new Error("🚫 It is not your turn to decide this transfer, or you have already signed it.");
  }

  const stage = plan[transfer.currentStage];
  const now = new Date();

  if (decision === "reject") {
    await prisma.$transaction(async (tx) => {
      await tx.transferApproval.update({
        where: { transferId_stage: { transferId: transfer.id, stage: transfer.currentStage } },
        data: {
          decision: ApprovalDecision.REJECTED,
          approverId: scope.id,
          approverName: scope.name,
          comment,
          decidedAt: now,
        },
      });
      await tx.transferRequest.update({
        where: { id: transfer.id },
        data: { status: TransferStatus.REJECTED, openKey: null },
      });
      await tx.auditLog.create({
        data: {
          actorId: scope.id,
          actorName: scope.name,
          action: "TRANSFER_REJECTED",
          summary: `Transfer rejected at ${stage.title}: ${transfer.studentName}, ${transfer.fromSchoolName} → ${transfer.toSchoolName}${comment ? ` — ${comment}` : ""}`,
        },
      });
    });
    refreshTransfers();
    redirect(`/transfers/${transfer.id}`);
  }

  const isFinal = transfer.currentStage >= transfer.totalStages - 1;

  if (!isFinal) {
    await prisma.$transaction(async (tx) => {
      await tx.transferApproval.update({
        where: { transferId_stage: { transferId: transfer.id, stage: transfer.currentStage } },
        data: {
          decision: ApprovalDecision.APPROVED,
          approverId: scope.id,
          approverName: scope.name,
          comment,
          decidedAt: now,
        },
      });
      await tx.transferRequest.update({
        where: { id: transfer.id },
        data: { currentStage: { increment: 1 } },
      });
      await tx.auditLog.create({
        data: {
          actorId: scope.id,
          actorName: scope.name,
          action: "TRANSFER_APPROVED",
          summary: `Transfer approved at ${stage.title}: ${transfer.studentName}, ${transfer.fromSchoolName} → ${transfer.toSchoolName}`,
        },
      });
    });
  } else {
    await prisma.$transaction(async (tx) => {
      const fresh = await tx.transferRequest.findUnique({
        where: { id: transfer.id },
        include: { approvals: { orderBy: { stage: "asc" } } },
      });
      if (!fresh || fresh.status !== TransferStatus.PENDING)
        throw new Error("This request was closed by another officer. Refresh the page.");

      await tx.transferApproval.update({
        where: { transferId_stage: { transferId: fresh.id, stage: fresh.currentStage } },
        data: {
          decision: ApprovalDecision.APPROVED,
          approverId: scope.id,
          approverName: scope.name,
          comment,
          decidedAt: now,
        },
      });

      if (fresh.effectiveDate.getTime() <= startOfTodayUtc().getTime()) {
        // The boundary has arrived: move the learner now.
        await completeTransfer(tx, fresh, scope.id, scope.name, comment);
      } else {
        // All signatures are in, but the learner must stay at the releasing
        // school until the term/year boundary. applyDueTransfers() completes it.
        await tx.transferRequest.update({
          where: { id: fresh.id },
          data: { currentStage: fresh.totalStages },
        });
        await tx.auditLog.create({
          data: {
            actorId: scope.id,
            actorName: scope.name,
            action: "TRANSFER_SCHEDULED",
            summary: `Transfer fully approved: ${fresh.studentName}, ${fresh.fromSchoolName} → ${fresh.toSchoolName}. Scheduled for ${fresh.effectiveDate.toISOString().slice(0, 10)}.`,
          },
        });
      }
    });
  }

  refreshTransfers();
  redirect(`/transfers/${transfer.id}`);
}

/** The requester (or the source school's headteacher) can withdraw an open request. */
export async function cancelTransfer(formData: FormData) {
  const scope = await begin();
  assertRoles(scope, [
    Role.SUPER_ADMIN,
    Role.REGION_ADMIN,
    Role.DISTRICT_ADMIN,
    Role.CIRCUIT_ADMIN,
    Role.SCHOOL_ADMIN,
  ]);
  const id = z.string().min(1).parse(text(formData, "id"));
  const reason = text(formData, "reason").slice(0, 400) || null;

  const transfer = await prisma.transferRequest.findUnique({ where: { id } });
  if (!transfer) throw new Error("Transfer request not found.");
  if (transfer.status !== TransferStatus.PENDING)
    throw new Error("Only an open transfer can be cancelled.");

  const isRequester = transfer.requestedById === scope.id;
  const isSourceHead = scope.role === Role.SCHOOL_ADMIN && scope.schoolId === transfer.fromSchoolId;
  const isNational = scope.role === Role.SUPER_ADMIN;
  if (!isRequester && !isSourceHead && !isNational)
    throw new Error("Only the school that opened the transfer can cancel it.");

  await prisma.$transaction(async (tx) => {
    await tx.transferRequest.update({
      where: { id: transfer.id },
      data: { status: TransferStatus.CANCELLED, openKey: null },
    });
    await tx.auditLog.create({
      data: {
        actorId: scope.id,
        actorName: scope.name,
        action: "TRANSFER_CANCELLED",
        summary: `Transfer cancelled: ${transfer.studentName}, ${transfer.fromSchoolName} → ${transfer.toSchoolName}${reason ? ` — ${reason}` : ""}`,
      },
    });
  });

  refreshTransfers();
  redirect(`/transfers/${transfer.id}`);
}
