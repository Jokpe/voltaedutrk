/**
 * Edge-safe RBAC rules. No Prisma / NextAuth imports here so middleware can
 * use them in the Edge runtime and unit tests can run them in plain Node.
 */

export const ALL_ROLES = [
  "SUPER_ADMIN",
  "REGION_ADMIN",
  "DISTRICT_ADMIN",
  "CIRCUIT_ADMIN",
  "SCHOOL_ADMIN",
  "TEACHER",
  "STUDENT",
  "PARENT",
] as const;

export type RoleKey = (typeof ALL_ROLES)[number];

export const ROLE_RANK: Record<RoleKey, number> = {
  SUPER_ADMIN: 0,
  REGION_ADMIN: 1,
  DISTRICT_ADMIN: 2,
  CIRCUIT_ADMIN: 3,
  SCHOOL_ADMIN: 4,
  TEACHER: 5,
  STUDENT: 6,
  PARENT: 7,
};

const ADMINS: RoleKey[] = [
  "SUPER_ADMIN",
  "REGION_ADMIN",
  "DISTRICT_ADMIN",
  "CIRCUIT_ADMIN",
  "SCHOOL_ADMIN",
];
const STAFF: RoleKey[] = [...ADMINS, "TEACHER"];
const ADMIN_ROLES: RoleKey[] = [...ADMINS];
const EVERYONE: RoleKey[] = [...ALL_ROLES];

/** Which roles may open which URL prefix. */
export const PATH_RULES: { prefix: string; roles: RoleKey[] }[] = [
  { prefix: "/dashboard", roles: EVERYONE },
  { prefix: "/suspended", roles: EVERYONE },
  { prefix: "/pending-approval", roles: EVERYONE },
  { prefix: "/invites", roles: STAFF },
  // The Nuclear Control Room: the Developer / Super Admin only.
  { prefix: "/manage/control", roles: ["SUPER_ADMIN"] },
  { prefix: "/manage/regions", roles: ["SUPER_ADMIN"] },
  { prefix: "/manage/districts", roles: ["SUPER_ADMIN", "REGION_ADMIN"] },
  { prefix: "/manage/circuits", roles: ["SUPER_ADMIN", "REGION_ADMIN", "DISTRICT_ADMIN"] },
  { prefix: "/manage/schools", roles: ["SUPER_ADMIN", "REGION_ADMIN", "DISTRICT_ADMIN", "CIRCUIT_ADMIN"] },
  { prefix: "/manage/users", roles: STAFF },
  { prefix: "/manage/approvals", roles: ADMIN_ROLES },
  { prefix: "/manage/classes", roles: ["SCHOOL_ADMIN", "TEACHER"] },
  { prefix: "/manage/subjects", roles: ADMINS },
  // The Developer Resource Hub publishes to every school at once.
  { prefix: "/manage/resources", roles: ["SUPER_ADMIN"] },
  // School Admin workspace — a school never has a schoolId of another school.
  { prefix: "/school", roles: ["SCHOOL_ADMIN"] },
  // One click from an admin's dashboard to their own auto-generated public site.
  {
    prefix: "/site",
    roles: ["REGION_ADMIN", "DISTRICT_ADMIN", "CIRCUIT_ADMIN", "SCHOOL_ADMIN"],
  },
  // Assignments are also a learner's homework, so this one sits before /teaching.
  { prefix: "/teaching/assignments", roles: [...STAFF, "STUDENT", "PARENT"] },
  { prefix: "/teaching", roles: STAFF },
  { prefix: "/learning/attendance", roles: ["STUDENT", "PARENT"] },
  { prefix: "/learning/timetable", roles: ["STUDENT", "PARENT", "TEACHER", "SCHOOL_ADMIN"] },
  { prefix: "/learning", roles: EVERYONE },
  { prefix: "/announcements", roles: EVERYONE },
  { prefix: "/profile", roles: EVERYONE },
  { prefix: "/mfa", roles: EVERYONE },
  { prefix: "/subscribe", roles: ["STUDENT"] },
  { prefix: "/audit", roles: ADMINS },
  // A transfer touches two schools, so every supervising level may read it.
  { prefix: "/transfers", roles: ADMINS },
];

/**
 * Registration links and the automatically generated public websites must work
 * for visitors who are not signed in. The slug is public by design; nothing
 * private (full child names, scores of a specific learner) is exposed there.
 */
export const PUBLIC_PATH_PREFIXES = ["/join", "/register", "/r", "/d", "/c", "/s"];

export function rolesForPath(pathname: string): RoleKey[] | null {
  const rule = PATH_RULES.find(
    (item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`)
  );
  return rule?.roles ?? null;
}

/** Geographic fields stored on every user / JWT. */
export const GEO_FIELDS = ["regionId", "districtId", "circuitId", "schoolId"] as const;
export type GeoField = (typeof GEO_FIELDS)[number];

/**
 * A path segment that represents a geographic record id, e.g.
 * `/manage/districts/dcj123` is the same as `?districtId=dcj123`.
 */
export const PATH_ID_RULES: { prefix: string; field: GeoField }[] = [
  { prefix: "/manage/regions", field: "regionId" },
  { prefix: "/manage/districts", field: "districtId" },
  { prefix: "/manage/circuits", field: "circuitId" },
  { prefix: "/manage/schools", field: "schoolId" },
  { prefix: "/school", field: "schoolId" },
];

/**
 * Real pages below a prefix that are NOT a geographic id. Without this,
 * `/school/subjects` or `/school/site` would look like a foreign schoolId.
 */
const STATIC_CHILD_SEGMENTS: Record<string, string[]> = {
  "/school": ["subjects", "promote", "timetable", "site"],
};

export type AccessToken = {
  role?: string;
  regionId?: string | null;
  districtId?: string | null;
  circuitId?: string | null;
  schoolId?: string | null;
};

export type AccessInput = {
  pathname: string;
  searchParams?: Record<string, string | string[] | undefined>;
  token: AccessToken | null;
};

export type AccessDecision =
  | { allowed: true }
  | { allowed: false; status: 401 | 403; reason: string };

function requestedScope(input: AccessInput): Partial<Record<GeoField, string>> {
  const found: Partial<Record<GeoField, string>> = {};

  for (const field of GEO_FIELDS) {
    const value = input.searchParams?.[field];
    const single = Array.isArray(value) ? value[value.length - 1] : value;
    if (single) found[field] = single;
  }

  for (const rule of PATH_ID_RULES) {
    if (!input.pathname.startsWith(`${rule.prefix}/`)) continue;
    const match = input.pathname.match(new RegExp(`^${rule.prefix}/([^/]+)/?$`));
    const segment = match?.[1];
    if (segment && !STATIC_CHILD_SEGMENTS[rule.prefix]?.includes(segment)) {
      found[rule.field] = segment;
    }
  }

  return found;
}

/**
 * Pure RBAC + tenant-boundary decision.
 *
 * 401 => no session (middleware redirects to /login).
 * 403 => signed in but either the role may not open the path, or the URL asks
 *        for a region / district / circuit / school that is not the user's own.
 *
 * A SUPER_ADMIN carries no geographic id, so they pass every boundary.
 * Every other role carries its own chain; any requested id in that chain that
 * differs from the token value is refused with 403.
 */
export function evaluateAccess(input: AccessInput): AccessDecision {
  if (PUBLIC_PATH_PREFIXES.some((prefix) => input.pathname === prefix || input.pathname.startsWith(`${prefix}/`))) {
    return { allowed: true };
  }
  if (!input.token) return { allowed: false, status: 401, reason: "Not signed in" };
  const token = input.token;

  const role = token.role as RoleKey | undefined;
  if (!role || !ALL_ROLES.includes(role)) {
    return { allowed: false, status: 403, reason: "Unknown or missing role" };
  }

  const allowedRoles = rolesForPath(input.pathname);
  if (allowedRoles && !allowedRoles.includes(role)) {
    return {
      allowed: false,
      status: 403,
      reason: `The ${role.replace(/_/g, " ").toLowerCase()} role cannot open ${input.pathname}`,
    };
  }

  const requested = requestedScope(input);

  // Deepest geographic level the token actually owns. A user who owns a
  // district may ask for a school only when the request also carries that
  // district: a bare `schoolId` cannot prove it belongs to their chain.
  const ownedIndex = GEO_FIELDS.reduce(
    (deepest, field, index) => (token[field] ? index : deepest),
    -1
  );

  for (const field of GEO_FIELDS) {
    const askedFor = requested[field];
    if (!askedFor) continue;
    if (role === "SUPER_ADMIN") continue;

    const own = token[field];
    if (own && askedFor !== own) {
      return {
        allowed: false,
        status: 403,
        reason: `You may only access your own ${field.replace("Id", "")} (cross-tenant request blocked)`,
      };
    }
    if (own) continue;

    const askedIndex = GEO_FIELDS.indexOf(field);
    const ancestor = GEO_FIELDS[ownedIndex];
    if (askedIndex <= ownedIndex || !ancestor || token[ancestor] !== requested[ancestor]) {
      return {
        allowed: false,
        status: 403,
        reason: `That ${field.replace("Id", "")} is outside your area (incomplete geographic chain)`,
      };
    }
  }

  return { allowed: true };
}
