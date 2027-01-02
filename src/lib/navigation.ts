import { Role } from "@prisma/client";
import { ADMIN_ROLES, TEACHING_ROLES } from "@/lib/roles";

export type NavItem = {
  label: string;
  href: string;
  emoji: string;
  roles: Role[];
  group: "Main" | "Manage" | "Teaching" | "Learning" | "Community";
};

const STAFF: Role[] = [...ADMIN_ROLES, Role.TEACHER];

export const NAV_ITEMS: NavItem[] = [
  { label: "My Dashboard", href: "/dashboard", emoji: "🏠", roles: Object.values(Role), group: "Main" },
  {
    label: "Control Room",
    href: "/manage/control",
    emoji: "☢️",
    roles: [Role.SUPER_ADMIN],
    group: "Manage",
  },
  { label: "Invite Chain", href: "/invites", emoji: "🔗", roles: STAFF, group: "Manage" },
  { label: "Resource Hub", href: "/manage/resources", emoji: "🚀", roles: [Role.SUPER_ADMIN], group: "Manage" },
  { label: "School Desk", href: "/school", emoji: "🏫", roles: [Role.SCHOOL_ADMIN], group: "Manage" },
  { label: "My Website", href: "/school/site", emoji: "🌐", roles: [Role.SCHOOL_ADMIN], group: "Manage" },
  { label: "Assign Subjects", href: "/school/subjects", emoji: "📚", roles: [Role.SCHOOL_ADMIN], group: "Manage" },
  { label: "Promote Learners", href: "/school/promote", emoji: "🎓", roles: [Role.SCHOOL_ADMIN], group: "Manage" },
  { label: "Transfers", href: "/transfers", emoji: "🔁", roles: ADMIN_ROLES, group: "Manage" },
  { label: "Build Timetable", href: "/school/timetable", emoji: "🗓️", roles: [Role.SCHOOL_ADMIN], group: "Manage" },
  {
    label: "Regions",
    href: "/manage/regions",
    emoji: "🌍",
    roles: [Role.SUPER_ADMIN],
    group: "Manage",
  },
  {
    label: "Districts",
    href: "/manage/districts",
    emoji: "🏙️",
    roles: [Role.SUPER_ADMIN, Role.REGION_ADMIN],
    group: "Manage",
  },
  {
    label: "Circuits",
    href: "/manage/circuits",
    emoji: "🧭",
    roles: [Role.SUPER_ADMIN, Role.REGION_ADMIN, Role.DISTRICT_ADMIN],
    group: "Manage",
  },
  {
    label: "Schools",
    href: "/manage/schools",
    emoji: "🏫",
    roles: [Role.SUPER_ADMIN, Role.REGION_ADMIN, Role.DISTRICT_ADMIN, Role.CIRCUIT_ADMIN],
    group: "Manage",
  },
  {
    label: "People",
    href: "/manage/users",
    emoji: "👥",
    roles: STAFF,
    group: "Manage",
  },  {
    label: "Approvals",
    href: "/manage/approvals",
    emoji: "?",
    roles: ADMIN_ROLES,
    group: "Manage",
  },
  {
    label: "Classes",
    href: "/manage/classes",
    emoji: "🎒",
    roles: [Role.SCHOOL_ADMIN, Role.TEACHER],
    group: "Manage",
  },
  {
    label: "Subjects",
    href: "/manage/subjects",
    emoji: "📘",
    roles: ADMIN_ROLES,
    group: "Manage",
  },
  {
    label: "My Public Site",
    href: "/site",
    emoji: "🌍",
    roles: [Role.REGION_ADMIN, Role.DISTRICT_ADMIN, Role.CIRCUIT_ADMIN, Role.SCHOOL_ADMIN],
    group: "Manage",
  },
  {
    label: "Scores",
    href: "/teaching/scores",
    emoji: "📝",
    roles: TEACHING_ROLES,
    group: "Teaching",
  },
  {
    label: "Attendance",
    href: "/teaching/attendance",
    emoji: "✅",
    roles: TEACHING_ROLES,
    group: "Teaching",
  },
  {
    label: "Assignments",
    href: "/teaching/assignments",
    emoji: "📌",
    roles: TEACHING_ROLES,
    group: "Teaching",
  },
  {
    label: "Performance",
    href: "/teaching/performance",
    emoji: "📈",
    roles: TEACHING_ROLES,
    group: "Teaching",
  },
  {
    label: "My Assignments",
    href: "/teaching/assignments",
    emoji: "📌",
    roles: [Role.STUDENT, Role.PARENT],
    group: "Learning",
  },
  {
    label: "My Results",
    href: "/learning/results",
    emoji: "🏆",
    roles: Object.values(Role),
    group: "Learning",
  },
  {
    label: "My Attendance",
    href: "/learning/attendance",
    emoji: "✅",
    roles: [Role.STUDENT, Role.PARENT],
    group: "Learning",
  },
  {
    label: "My Timetable",
    href: "/learning/timetable",
    emoji: "🗓️",
    roles: [Role.STUDENT, Role.PARENT, Role.TEACHER, Role.SCHOOL_ADMIN],
    group: "Learning",
  },
  {
    label: "Resources",
    href: "/learning/resources",
    emoji: "📚",
    roles: Object.values(Role),
    group: "Learning",
  },
  {
    label: "The Arcade",
    href: "/learning/games",
    emoji: "🎮",
    roles: Object.values(Role),
    group: "Learning",
  },
  {
    label: "Student Pass",
    href: "/subscribe",
    emoji: "📱",
    roles: [Role.STUDENT],
    group: "Learning",
  },
  {
    label: "Announcements",
    href: "/announcements",
    emoji: "📣",
    roles: Object.values(Role),
    group: "Community",
  },
  {
    label: "My Profile",
    href: "/profile",
    emoji: "😊",
    roles: Object.values(Role),
    group: "Community",
  },
  {
    label: "Two-factor Auth",
    href: "/mfa",
    emoji: "🔐",
    roles: Object.values(Role),
    group: "Community",
  },
  {
    label: "Audit Log",
    href: "/audit",
    emoji: "🛡️",
    roles: ADMIN_ROLES,
    group: "Community",
  },
];

export const NAV_GROUPS = ["Main", "Manage", "Teaching", "Learning", "Community"] as const;

export function navForRole(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
