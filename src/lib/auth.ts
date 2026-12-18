import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { ApprovalStatus, RegistrationSource, Role } from "@prisma/client";
import { assertAuthSecret, nextAuthSecret } from "@/lib/env";
import { logWarn } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import {
  clientIpFingerprint, consumeThrottle, hashThrottleKey, resetThrottle, throttleAllows,
} from "@/lib/throttle";
import { decryptTotpSecret, verifyTotp } from "@/lib/totp";

/** Failed attempts per identity / per source in a one-hour window. */
const LOGIN_PER_USER = 8;
const LOGIN_PER_IP = 40;

export const authOptions: NextAuthOptions = {
  // No committed fallback in production. nextAuthSecret() is undefined when
  // misconfigured, so NextAuth refuses to issue or read sessions.
  secret: nextAuthSecret(),
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Jokpe EduTrk Login",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "you@jokpe-edu.gov.gh" },
        password: { label: "Password", type: "password" },
        mfaCode: { label: "Authenticator code", type: "text" },
      },
      async authorize(credentials) {
        assertAuthSecret();
        if (!credentials?.email || !credentials?.password) return null;
        const email = credentials.email.trim().toLowerCase();
        const userKey = hashThrottleKey("login:user", email);
        const ipKey = await clientIpFingerprint();

        if (
          !(await throttleAllows(userKey, LOGIN_PER_USER)) ||
          (ipKey !== null && !(await throttleAllows(ipKey, LOGIN_PER_IP)))
        ) {
          logWarn("login_throttled", { userKey, fromIp: ipKey !== null });
          await prisma.auditLog.create({
            data: {
              actorName: "Login guard",
              action: "LOGIN_THROTTLED",
              summary: `Blocked a login attempt (${userKey}).`,
            },
          });
          return null;
        }

        const fail = async () => {
          await consumeThrottle(userKey, LOGIN_PER_USER);
          if (ipKey) await consumeThrottle(ipKey, LOGIN_PER_IP);
          return null;
        };

        const user = await prisma.user.findUnique({
          where: { email },
          include: {
            region: { select: { approved: true, suspendedAt: true } },
            district: { select: { suspendedAt: true } },
            school: { select: { suspendedAt: true } },
          },
        });
        if (!user) return fail();
        if (!(await bcrypt.compare(credentials.password, user.passwordHash))) return fail();

        // Suspension and pending-region approval are checked live, so a
        // Control Room switch takes effect at the next login attempt.
        if (user.region && (!user.region.approved || user.region.suspendedAt)) return fail();
        if (user.district?.suspendedAt || user.school?.suspendedAt) return fail();

        if (!user.active) {
          logWarn("login_inactive", { userId: user.id, source: user.registrationSource, approval: user.approvalStatus });
          if (user.registrationSource === RegistrationSource.SELF && user.approvalStatus === ApprovalStatus.PENDING) {
            throw new Error("PENDING_APPROVAL");
          }
          if (user.registrationSource === RegistrationSource.SELF && user.approvalStatus === ApprovalStatus.REJECTED) {
            throw new Error("REGISTRATION_REJECTED");
          }
          return null;
        }

        // Optional app-based second factor. Throwing a named error lets the
        // login form ask for a code without issuing a partial session.
        if (user.mfaEnabled) {
          const mfaKey = hashThrottleKey("login:mfa", user.id);
          if (!(await throttleAllows(mfaKey, 8))) {
            logWarn("mfa_throttled", { userKey });
            throw new Error("MFA_TOO_MANY_ATTEMPTS");
          }
          const code = String(credentials.mfaCode ?? "").trim();
          if (!code) throw new Error("MFA_REQUIRED");
          let verified = false;
          try {
            verified = verifyTotp(decryptTotpSecret(user.mfaSecret ?? ""), code);
          } catch {
            verified = false;
          }
          if (!verified) {
            await consumeThrottle(mfaKey, 8);
            logWarn("mfa_failed", { userKey });
            throw new Error("MFA_INVALID");
          }
          await resetThrottle(mfaKey);
        }

        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });
        // Only clear the per-identity bucket. Clearing the shared IP bucket on
        // one success would let an attacker rotate known accounts to evade it.
        await resetThrottle(userKey);

        const [classLinks, childLinks] = await Promise.all([
          prisma.teacherClass.findMany({ where: { teacherId: user.id }, select: { classId: true } }),
          prisma.parentStudent.findMany({ where: { parentId: user.id }, select: { studentId: true } }),
        ]);

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          emoji: user.emoji,
          regionId: user.regionId,
          districtId: user.districtId,
          circuitId: user.circuitId,
          schoolId: user.schoolId,
          classId: user.classId,
          classIds: classLinks.map((link) => link.classId),
          childIds: childLinks.map((link) => link.studentId),
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        Object.assign(token, {
          id: user.id,
          role: user.role,
          emoji: user.emoji ?? "??",
          regionId: user.regionId,
          districtId: user.districtId,
          circuitId: user.circuitId,
          schoolId: user.schoolId,
          classId: user.classId,
          classIds: user.classIds ?? [],
          childIds: user.childIds ?? [],
          sessionVersion: user.sessionVersion ?? 0,
        });
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id!;
        session.user.role = token.role ?? Role.STUDENT;
        session.user.emoji = token.emoji ?? "??";
        session.user.regionId = token.regionId;
        session.user.districtId = token.districtId;
        session.user.circuitId = token.circuitId;
        session.user.schoolId = token.schoolId;
        session.user.classId = token.classId;
        session.user.classIds = token.classIds ?? [];
        session.user.childIds = token.childIds ?? [];
        session.user.sessionVersion = token.sessionVersion ?? 0;
      }
      return session;
    },
  },
};
