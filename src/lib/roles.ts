import { Role } from "@prisma/client";

/** Lower number = more powerful. You may only manage roles strictly below your own. */
export const ROLE_LEVEL: Record<Role, number> = {
  SUPER_ADMIN: 0,
  REGION_ADMIN: 1,
  DISTRICT_ADMIN: 2,
  CIRCUIT_ADMIN: 3,
  SCHOOL_ADMIN: 4,
  TEACHER: 5,
  STUDENT: 6,
  PARENT: 7,
};

export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: "Developer / Super Admin",
  REGION_ADMIN: "Region Admin",
  DISTRICT_ADMIN: "District Admin",
  CIRCUIT_ADMIN: "Circuit Admin",
  SCHOOL_ADMIN: "School Admin / Headteacher",
  TEACHER: "Teacher",
  STUDENT: "Student",
  PARENT: "Parent / Guardian",
};

export const ROLE_EMOJI: Record<Role, string> = {
  SUPER_ADMIN: "👑",
  REGION_ADMIN: "🌍",
  DISTRICT_ADMIN: "🏙️",
  CIRCUIT_ADMIN: "🧭",
  SCHOOL_ADMIN: "🏫",
  TEACHER: "👩‍🏫",
  STUDENT: "🧒",
  PARENT: "👨‍👩‍👧",
};

export const ROLE_COLOR: Record<Role, string> = {
  SUPER_ADMIN: "bg-grape text-white",
  REGION_ADMIN: "bg-tangerine text-white",
  DISTRICT_ADMIN: "bg-bubblegum text-white",
  CIRCUIT_ADMIN: "bg-sky text-ink",
  SCHOOL_ADMIN: "bg-mint text-white",
  TEACHER: "bg-sunshine text-ink",
  STUDENT: "bg-bubblegum text-white",
  PARENT: "bg-grape text-white",
};

export const ADMIN_ROLES: Role[] = [
  Role.SUPER_ADMIN,
  Role.REGION_ADMIN,
  Role.DISTRICT_ADMIN,
  Role.CIRCUIT_ADMIN,
  Role.SCHOOL_ADMIN,
];

export const TEACHING_ROLES: Role[] = [...ADMIN_ROLES, Role.TEACHER];

export const EDITABLE_ROLES: Role[] = [
  Role.REGION_ADMIN,
  Role.DISTRICT_ADMIN,
  Role.CIRCUIT_ADMIN,
  Role.SCHOOL_ADMIN,
  Role.TEACHER,
  Role.STUDENT,
  Role.PARENT,
];

export function canManage(actorRole: Role, targetRole: Role): boolean {
  return ROLE_LEVEL[actorRole] < ROLE_LEVEL[targetRole];
}

export function isAdminRole(role: Role): boolean {
  return ROLE_LEVEL[role] <= ROLE_LEVEL.SCHOOL_ADMIN;
}

/** Roles this actor is allowed to create — never their own or a higher role. */
export function assignableRoles(actorRole: Role): Role[] {
  return EDITABLE_ROLES.filter((role) => canManage(actorRole, role));
}
