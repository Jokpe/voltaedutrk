import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET ?? "jokpe-edutrk-development-secret-change-me",
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Jokpe EduTrk Login",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "you@jokpe-edu.gov.gh" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        const user = await prisma.user.findUnique({
          where: { email: credentials.email.trim().toLowerCase() },
          include: {
            region: { select: { approved: true, suspendedAt: true } },
            district: { select: { suspendedAt: true } },
            school: { select: { suspendedAt: true } },
          },
        });
        if (!user || !user.active) return null;
        if (!(await bcrypt.compare(credentials.password, user.passwordHash))) return null;

        // Suspension and pending-region approval are checked live, so a
        // Control Room switch takes effect at the next login attempt.
        if (user.region && (!user.region.approved || user.region.suspendedAt)) return null;
        if (user.district?.suspendedAt || user.school?.suspendedAt) return null;

        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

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
          emoji: user.emoji ?? "🙂",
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
        session.user.emoji = token.emoji ?? "🙂";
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
