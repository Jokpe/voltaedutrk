"use server";

import { revalidatePath } from "next/cache";
import { ApprovalStatus, RegistrationSource, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ADMIN_ROLES, canManage } from "@/lib/roles";
import { assertInScope, requireScope, schoolIdFor } from "@/lib/scope";

function refresh() {
  revalidatePath("/manage/approvals");
  revalidatePath("/manage/users");
  revalidatePath("/dashboard");
}

async function begin() {
  const scope = await requireScope();
  if (!ADMIN_ROLES.includes(scope.role)) throw new Error("Only administrators can approve registrations.");
  return scope;
}

export async function approveSelfRegistration(formData: FormData) {
  const scope = await begin();
  const id = z.string().min(1).parse(String(formData.get("userId") ?? ""));
  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, role: true, regionId: true, districtId: true, circuitId: true, schoolId: true, registrationSource: true, approvalStatus: true },
  });
  if (!target) throw new Error("Account not found.");
  if (target.registrationSource !== RegistrationSource.SELF) throw new Error("This account was not self-registered.");
  if (target.role !== Role.STUDENT) throw new Error("Only student self-registrations can be approved here.");
  if (target.approvalStatus !== ApprovalStatus.PENDING) throw new Error("This registration is no longer pending.");
  if (!canManage(scope.role, target.role)) throw new Error("You cannot manage that account.");
  assertInScope(scope, { regionId: target.regionId, districtId: target.districtId, circuitId: target.circuitId, schoolId: target.schoolId });
  // Extra school boundary for school admins.
  if (scope.role === Role.SCHOOL_ADMIN) {
    if (target.schoolId !== schoolIdFor(scope)) throw new Error("That account is outside your school.");
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id },
      data: {
        active: true,
        approvalStatus: ApprovalStatus.APPROVED,
        approvedAt: new Date(),
        approvedById: scope.id,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorId: scope.id,
        actorName: scope.name,
        action: "APPROVE_REGISTRATION",
        summary: `Approved self-registered student ${target.name}`,
      },
    }),
  ]);
  refresh();
}

export async function rejectSelfRegistration(formData: FormData) {
  const scope = await begin();
  const id = z.string().min(1).parse(String(formData.get("userId") ?? ""));
  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, role: true, regionId: true, districtId: true, circuitId: true, schoolId: true, registrationSource: true, approvalStatus: true },
  });
  if (!target) throw new Error("Account not found.");
  if (target.registrationSource !== RegistrationSource.SELF) throw new Error("This account was not self-registered.");
  if (target.role !== Role.STUDENT) throw new Error("Only student self-registrations can be rejected here.");
  if (target.approvalStatus !== ApprovalStatus.PENDING) throw new Error("This registration is no longer pending.");
  if (!canManage(scope.role, target.role)) throw new Error("You cannot manage that account.");
  assertInScope(scope, { regionId: target.regionId, districtId: target.districtId, circuitId: target.circuitId, schoolId: target.schoolId });
  if (scope.role === Role.SCHOOL_ADMIN) {
    if (target.schoolId !== schoolIdFor(scope)) throw new Error("That account is outside your school.");
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id },
      data: {
        active: false,
        approvalStatus: ApprovalStatus.REJECTED,
        approvedAt: new Date(),
        approvedById: scope.id,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorId: scope.id,
        actorName: scope.name,
        action: "REJECT_REGISTRATION",
        summary: `Rejected self-registered student ${target.name}`,
      },
    }),
  ]);
  refresh();
}
