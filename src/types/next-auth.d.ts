import type { DefaultSession, DefaultUser } from "next-auth";
import type { DefaultJWT } from "next-auth/jwt";
import type { Role } from "@prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      emoji: string;
      regionId?: string | null;
      districtId?: string | null;
      circuitId?: string | null;
      schoolId?: string | null;
      classId?: string | null;
      classIds: string[];
      childIds: string[];
      sessionVersion: number;
    } & DefaultSession["user"];
  }

  interface User extends DefaultUser {
    role: Role;
    emoji?: string;
    regionId?: string | null;
    districtId?: string | null;
    circuitId?: string | null;
    schoolId?: string | null;
    classId?: string | null;
    classIds?: string[];
    childIds?: string[];
    sessionVersion?: number;
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id?: string;
    role?: Role;
    emoji?: string;
    regionId?: string | null;
    districtId?: string | null;
    circuitId?: string | null;
    schoolId?: string | null;
    classId?: string | null;
    classIds?: string[];
    childIds?: string[];
    sessionVersion?: number;
  }
}
