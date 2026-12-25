"use server";

import bcrypt from "bcryptjs";
import { ApprovalStatus, RegistrationSource, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { passwordSchema } from "@/lib/password";
import { resolveGeoPlacement, trimGeoForRole, issueAdmissionNumber } from "@/lib/user-service";
import { ensureSchoolClasses } from "@/lib/ensure-ghana-locations";
import { clientIpFingerprint, consumeThrottle, hashThrottleKey, throttleAllows } from "@/lib/throttle";

export type SelfRegisterResult = { ok: true } | { ok: false; error: string };

const REGISTER_PER_IP = 10;
const REGISTER_PER_EMAIL = 5;

function clean(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

export async function selfRegisterStudent(formData: FormData): Promise<SelfRegisterResult> {
  try {
    const name = z.string().min(2).max(80).parse(clean(formData.get("name"), 80));
    const email = z.email().max(254).parse(clean(formData.get("email"), 254).toLowerCase());
    const password = passwordSchema.parse(String(formData.get("password") ?? ""));
    const phone = clean(formData.get("phone"), 30) || null;
    const regionId = clean(formData.get("regionId"), 60) || null;
    const districtId = clean(formData.get("districtId"), 60) || null;
    const circuitId = clean(formData.get("circuitId"), 60) || null;
    const schoolId = clean(formData.get("schoolId"), 60) || null;
    const classId = clean(formData.get("classId"), 60) || null;

    if (!schoolId) return { ok: false, error: "Choose your school." };
    if (!classId) return { ok: false, error: "Choose your class." };

    const ip = await clientIpFingerprint();
    const emailKey = hashThrottleKey("register:email", email);
    const ipKey = ip ? hashThrottleKey("register:ip", ip) : null;
    const ipAllowed = ipKey ? await throttleAllows(ipKey, REGISTER_PER_IP) : true;
    const emailAllowed = await throttleAllows(emailKey, REGISTER_PER_EMAIL);
    if (!ipAllowed || !emailAllowed) {
      return { ok: false, error: "Too many registration attempts. Please try again later." };
    }
    // Count this attempt.
    if (ipKey) await consumeThrottle(ipKey, REGISTER_PER_IP);
    await consumeThrottle(emailKey, REGISTER_PER_EMAIL);

    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      return { ok: false, error: "An account with this email already exists. Try logging in or use password reset." };
    }

    const geo = await resolveGeoPlacement({ regionId, districtId, circuitId, schoolId });
    const placement = trimGeoForRole(Role.STUDENT, geo);
    if (!placement.schoolId) return { ok: false, error: "Choose your school." };

    await ensureSchoolClasses(placement.schoolId!);
    const schoolClass = await prisma.schoolClass.findUnique({ where: { id: classId }, select: { id: true, schoolId: true, name: true } });
    if (!schoolClass || schoolClass.schoolId !== placement.schoolId) {
      return { ok: false, error: "The selected class does not belong to the selected school." };
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const year = new Date().getUTCFullYear();

    await prisma.$transaction(async (tx) => {
      const dup = await tx.user.findUnique({ where: { email }, select: { id: true } });
      if (dup) throw new Error("An account with this email already exists.");

      const user = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: Role.STUDENT,
          phone,
          emoji: "??",
          active: false,
          registrationSource: RegistrationSource.SELF,
          approvalStatus: ApprovalStatus.PENDING,
          regionId: placement.regionId,
          districtId: placement.districtId,
          circuitId: placement.circuitId,
          schoolId: placement.schoolId,
          classId,
        },
        select: { id: true, name: true },
      });

      const profile = await tx.student.create({ data: { userId: user.id } });
      await tx.enrollment.create({ data: { studentId: profile.id, classId, year, active: true } });
      const admission = await issueAdmissionNumber(tx, placement.schoolId!, year);
      await tx.schoolRegistration.create({
        data: {
          studentUserId: user.id,
          schoolId: placement.schoolId!,
          schoolName: admission.schoolName,
          admissionNumber: admission.admissionNumber,
          status: "ACTIVE",
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "SELF_REGISTER_STUDENT",
          summary: `Self-registered student ${user.name} (${email}) for school ${placement.schoolId} class ${schoolClass.name} - pending approval`,
        },
      });
    }, { maxWait: 10_000, timeout: 30_000 });

    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Please check your details." };
    }
    return { ok: false, error: error instanceof Error ? error.message : "Could not create account." };
  }
}
