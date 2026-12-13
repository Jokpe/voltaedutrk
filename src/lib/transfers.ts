/**
 * Pure transfer rules: the approval matrix, term/year boundaries and the
 * school-scoped admission number format. No Prisma or React imports here so
 * the same rules power server actions, pages and the unit tests.
 */
import { Role, TransferStatus } from "@prisma/client";

export type TransferSchool = {
  id: string;
  name: string;
  code: string;
  regionId: string;
  districtId: string;
  circuitId: string;
  regionName: string;
  districtName: string;
  circuitName: string;
};

export type TransferActor = {
  id: string;
  name: string;
  role: Role;
  regionId?: string | null;
  districtId?: string | null;
  circuitId?: string | null;
  schoolId?: string | null;
};

export type ApprovalLevel = "SCHOOL" | "CIRCUIT" | "DISTRICT" | "REGION" | "NATIONAL";
export type ApprovalSide = "FROM" | "TO" | "BOTH";

export type StagePlan = {
  stage: number;
  role: Role;
  level: ApprovalLevel;
  title: string;
  side: ApprovalSide;
  scopeId: string | null;
};

export const TRANSFER_STATUS_LABEL = {
  PENDING: "Waiting for approval",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
} as const;

export const DECISION_LABEL = {
  PENDING: "Waiting",
  APPROVED: "Approved",
  REJECTED: "Rejected",
} as const;

/**
 * All signatures are in, but the term/year boundary has not arrived yet. The
 * request stays open (and the learner stays at the releasing school) until the
 * boundary, when the scheduled move is applied automatically.
 */
export function isScheduledTransfer(transfer: {
  status: TransferStatus;
  currentStage: number;
  totalStages: number;
}): boolean {
  return (
    transfer.status === TransferStatus.PENDING &&
    transfer.totalStages > 0 &&
    transfer.currentStage >= transfer.totalStages
  );
}

export function transferStatusLabel(transfer: {
  status: TransferStatus;
  currentStage: number;
  totalStages: number;
}): string {
  return isScheduledTransfer(transfer)
    ? "Approved · awaiting term start"
    : TRANSFER_STATUS_LABEL[transfer.status];
}

export const SIDE_LABEL: Record<ApprovalSide, string> = {
  FROM: "Releasing school",
  TO: "Receiving school",
  BOTH: "Both schools",
};

/** Human phrase used inside a stage title. */
function sidePhrase(side: ApprovalSide): string {
  return side === "TO" ? "receiving side" : side === "FROM" ? "releasing side" : "both schools";
}

const AREA_TITLE: Record<"CIRCUIT" | "DISTRICT" | "REGION", string> = {
  CIRCUIT: "Circuit Supervisor",
  DISTRICT: "District Director",
  REGION: "Regional Director",
};

const LEVEL_ROLE: Record<ApprovalLevel, Role> = {
  SCHOOL: Role.SCHOOL_ADMIN,
  CIRCUIT: Role.CIRCUIT_ADMIN,
  DISTRICT: Role.DISTRICT_ADMIN,
  REGION: Role.REGION_ADMIN,
  NATIONAL: Role.SUPER_ADMIN,
};

function schoolStage(school: TransferSchool, side: ApprovalSide): Omit<StagePlan, "stage"> {
  return {
    role: LEVEL_ROLE.SCHOOL,
    level: "SCHOOL",
    side,
    scopeId: school.id,
    title: `${school.name} — Headteacher (${sidePhrase(side)})`,
  };
}

function areaStage(
  level: Exclude<ApprovalLevel, "SCHOOL" | "NATIONAL">,
  id: string,
  label: string,
  side: ApprovalSide
): Omit<StagePlan, "stage"> {
  return {
    role: LEVEL_ROLE[level],
    level,
    side,
    scopeId: id,
    title: `${label} — ${AREA_TITLE[level]} (${sidePhrase(side)})`,
  };
}

/**
 * The approval matrix. Destination school first (it confirms class and space),
 * then the releasing school, then every crossed supervisory level, with both
 * sides signing and the lowest common authority giving the final approval.
 *
 * Same circuit          → both schools + Circuit Admin
 * Same district         → both schools + both circuits + District Admin
 * Same region           → both schools + both circuits + both districts + Region Admin
 * Cross-region          → all of the above for both regions + Super Admin
 */
export function buildApprovalPlan(from: TransferSchool, to: TransferSchool): StagePlan[] {
  const stages: Omit<StagePlan, "stage">[] = [schoolStage(to, "TO"), schoolStage(from, "FROM")];

  const differentCircuit = from.circuitId !== to.circuitId;
  const differentDistrict = from.districtId !== to.districtId;
  const differentRegion = from.regionId !== to.regionId;

  // The shared circuit supervisor signs when both schools are in one circuit;
  // otherwise both circuits sign.
  if (!differentCircuit) {
    stages.push(areaStage("CIRCUIT", from.circuitId, from.circuitName, "BOTH"));
  } else {
    stages.push(
      areaStage("CIRCUIT", to.circuitId, to.circuitName, "TO"),
      areaStage("CIRCUIT", from.circuitId, from.circuitName, "FROM")
    );
  }

  // Crossing a circuit requires the district to sign; a shared district signs once.
  if (differentCircuit) {
    if (!differentDistrict) {
      stages.push(areaStage("DISTRICT", from.districtId, from.districtName, "BOTH"));
    } else {
      stages.push(
        areaStage("DISTRICT", to.districtId, to.districtName, "TO"),
        areaStage("DISTRICT", from.districtId, from.districtName, "FROM")
      );
    }
  }

  // Crossing a district requires the region to sign; a shared region signs once.
  // Crossing a region additionally requires both regions and the Super Admin.
  if (differentDistrict) {
    if (!differentRegion) {
      stages.push(areaStage("REGION", from.regionId, from.regionName, "BOTH"));
    } else {
      stages.push(
        areaStage("REGION", to.regionId, to.regionName, "TO"),
        areaStage("REGION", from.regionId, from.regionName, "FROM"),
        {
          role: LEVEL_ROLE.NATIONAL,
          level: "NATIONAL",
          side: "BOTH",
          scopeId: null,
          title: "Developer / Super Admin — final national approval",
        }
      );
    }
  }

  return stages.map((stage, index) => ({ ...stage, stage: index }));
}

/** True when this signed-in person is the officer for a specific stage. */
export function actorMatchesStage(
  stage: Pick<StagePlan, "role" | "scopeId">,
  actor: Pick<TransferActor, "role" | "regionId" | "districtId" | "circuitId" | "schoolId">
): boolean {
  if (stage.role !== actor.role) return false;
  switch (stage.role) {
    case Role.SUPER_ADMIN:
      return true;
    case Role.REGION_ADMIN:
      return Boolean(stage.scopeId) && actor.regionId === stage.scopeId;
    case Role.DISTRICT_ADMIN:
      return Boolean(stage.scopeId) && actor.districtId === stage.scopeId;
    case Role.CIRCUIT_ADMIN:
      return Boolean(stage.scopeId) && actor.circuitId === stage.scopeId;
    case Role.SCHOOL_ADMIN:
      return Boolean(stage.scopeId) && actor.schoolId === stage.scopeId;
    default:
      return false;
  }
}

/** The newest stage this actor is entitled to act on, if the request is open. */
export function stageForActor(plan: StagePlan[], actor: TransferActor): StagePlan | null {
  return plan.find((stage) => actorMatchesStage(stage, actor)) ?? null;
}

/**
 * A person may decide the current stage only when they match it and have not
 * already decided an earlier stage. This stops one officer signing twice.
 */
export function canDecide(
  plan: StagePlan[],
  currentStage: number,
  decidedApproverIds: string[],
  actor: TransferActor
): boolean {
  const stage = plan[currentStage];
  if (!stage) return false;
  if (!actorMatchesStage(stage, actor)) return false;
  return !decidedApproverIds.includes(actor.id);
}

/** Ghana term starts are September, January and April. A transfer lands on the 1st. */
export const TERM_BOUNDARY_MONTHS = [0, 3, 8] as const;

export function isTermBoundary(date: Date): boolean {
  return (
    date.getUTCDate() === 1 &&
    (TERM_BOUNDARY_MONTHS as readonly number[]).includes(date.getUTCMonth())
  );
}

/** Upcoming term/year boundaries, earliest first. */
export function startOfTodayUtc(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function upcomingBoundaries(now = new Date(), count = 6): Date[] {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const found: Date[] = [];
  for (let year = now.getUTCFullYear(); found.length < count && year <= now.getUTCFullYear() + 3; year++) {
    for (const month of TERM_BOUNDARY_MONTHS) {
      const date = new Date(Date.UTC(year, month, 1));
      if (date.getTime() >= start.getTime()) found.push(date);
    }
  }
  return found.slice(0, count);
}

export function formatBoundary(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function boundaryValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** `JMS001` from `JMS-001`, so numbers stay short and readable. */
export function admissionPrefix(schoolCode: string): string {
  const cleaned = schoolCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return cleaned.slice(0, 10) || "SCHOOL";
}

export function makeAdmissionNumber(prefix: string, year: number, value: number): string {
  return `${prefix}-${year}-${String(value).padStart(4, "0")}`;
}

export const TRANSFER_REASON_MAX = 600;

export function describeMove(from: TransferSchool, to: TransferSchool): string {
  if (from.id === to.id) return "Same school — use the promotion tool instead.";
  if (from.regionId !== to.regionId) return "Cross-region transfer · both regions + national approval";
  if (from.districtId !== to.districtId) return "Cross-district transfer · both districts + region approval";
  if (from.circuitId !== to.circuitId) return "Cross-circuit transfer · both circuits + district approval";
  return "Same-circuit transfer · circuit supervisor approval";
}

export type StoredApproval = {
  stage: number;
  role: Role;
  level: string;
  title: string;
  side: string;
  scopeId: string | null;
  decision: string;
  approverId: string | null;
};

/** Rebuilds the matrix from the stages saved with the request. */
export function planFromApprovals(approvals: StoredApproval[]): StagePlan[] {
  return [...approvals]
    .sort((a, b) => a.stage - b.stage)
    .map((approval) => ({
      stage: approval.stage,
      role: approval.role,
      level: approval.level as ApprovalLevel,
      title: approval.title,
      side: approval.side as ApprovalSide,
      scopeId: approval.scopeId,
    }));
}

export function decidedApproverIds(approvals: StoredApproval[]): string[] {
  return approvals
    .filter((approval) => approval.decision === "APPROVED" || approval.decision === "REJECTED")
    .map((approval) => approval.approverId)
    .filter((id): id is string => Boolean(id));
}

export type TransferGeography = {
  fromSchoolId: string;
  toSchoolId: string;
  fromCircuitId: string;
  toCircuitId: string;
  fromDistrictId: string;
  toDistrictId: string;
  fromRegionId: string;
  toRegionId: string;
};

/** A request is visible inside either side of the move, or nationally. */
export function canViewTransfer(
  scope: Pick<TransferActor, "role" | "regionId" | "districtId" | "circuitId" | "schoolId">,
  transfer: TransferGeography
): boolean {
  switch (scope.role) {
    case Role.SUPER_ADMIN:
      return true;
    case Role.REGION_ADMIN:
      return Boolean(scope.regionId) &&
        (scope.regionId === transfer.fromRegionId || scope.regionId === transfer.toRegionId);
    case Role.DISTRICT_ADMIN:
      return Boolean(scope.districtId) &&
        (scope.districtId === transfer.fromDistrictId || scope.districtId === transfer.toDistrictId);
    case Role.CIRCUIT_ADMIN:
      return Boolean(scope.circuitId) &&
        (scope.circuitId === transfer.fromCircuitId || scope.circuitId === transfer.toCircuitId);
    case Role.SCHOOL_ADMIN:
    case Role.TEACHER:
      return Boolean(scope.schoolId) &&
        (scope.schoolId === transfer.fromSchoolId || scope.schoolId === transfer.toSchoolId);
    default:
      return false;
  }
}
