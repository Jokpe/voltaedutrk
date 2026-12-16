import { Prisma, Role } from "@prisma/client";
import type { Scope } from "@/lib/scope";

const NONE = "__none__";

/** Narrowest tenant boundary for transfer lists and exports. */
export function transferVisibleWhere(scope: Scope): Prisma.TransferRequestWhereInput {
  switch (scope.role) {
    case Role.SUPER_ADMIN:
      return {};
    case Role.REGION_ADMIN:
      return { OR: [
        { fromRegionId: scope.regionId ?? NONE },
        { toRegionId: scope.regionId ?? NONE },
      ] };
    case Role.DISTRICT_ADMIN:
      return { OR: [
        { fromDistrictId: scope.districtId ?? NONE },
        { toDistrictId: scope.districtId ?? NONE },
      ] };
    case Role.CIRCUIT_ADMIN:
      return { OR: [
        { fromCircuitId: scope.circuitId ?? NONE },
        { toCircuitId: scope.circuitId ?? NONE },
      ] };
    default:
      return { OR: [
        { fromSchoolId: scope.schoolId ?? NONE },
        { toSchoolId: scope.schoolId ?? NONE },
      ] };
  }
}
