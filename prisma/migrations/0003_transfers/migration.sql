-- Student transfer workflow.
--
-- A transfer is a first-class request/approval flow. The learner keeps the same
-- durable `User.id`; the school-scoped admission number lives in
-- `school_registrations`, so a move closes the source registration and opens a
-- fresh one at the destination. `transfer_archives` is append-only (trigger at
-- the bottom), which makes the source school's footprint impossible to erase.

-- CreateEnum
CREATE TYPE "RegistrationStatus" AS ENUM ('ACTIVE', 'TRANSFERRED', 'GRADUATED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('PENDING', 'COMPLETED', 'REJECTED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "ApprovalDecision" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "school_registrations" (
    "id" TEXT NOT NULL,
    "studentUserId" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "schoolName" TEXT NOT NULL,
    "admissionNumber" TEXT NOT NULL,
    "admittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMP(3),
    "status" "RegistrationStatus" NOT NULL DEFAULT 'ACTIVE',
    "transferId" TEXT,

    CONSTRAINT "school_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_sequences" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "prefix" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "school_sequences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transfer_requests" (
    "id" TEXT NOT NULL,
    "studentUserId" TEXT NOT NULL,
    "studentName" TEXT NOT NULL,
    "fromSchoolId" TEXT NOT NULL,
    "fromSchoolName" TEXT NOT NULL,
    "fromRegionId" TEXT NOT NULL,
    "fromDistrictId" TEXT NOT NULL,
    "fromCircuitId" TEXT NOT NULL,
    "fromClassId" TEXT NOT NULL,
    "fromClassName" TEXT NOT NULL,
    "fromClassLevel" TEXT NOT NULL,
    "fromAdmissionNumber" TEXT NOT NULL,
    "toSchoolId" TEXT NOT NULL,
    "toSchoolName" TEXT NOT NULL,
    "toRegionId" TEXT NOT NULL,
    "toDistrictId" TEXT NOT NULL,
    "toCircuitId" TEXT NOT NULL,
    "toClassId" TEXT NOT NULL,
    "toClassName" TEXT NOT NULL,
    "toClassLevel" TEXT NOT NULL,
    "toAdmissionNumber" TEXT,
    "reason" TEXT NOT NULL,
    "effectiveDate" DATE NOT NULL,
    "status" "TransferStatus" NOT NULL DEFAULT 'PENDING',
    "currentStage" INTEGER NOT NULL DEFAULT 0,
    "totalStages" INTEGER NOT NULL,
    "openKey" TEXT,
    "requestedById" TEXT NOT NULL,
    "requestedByName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "transfer_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transfer_approvals" (
    "id" TEXT NOT NULL,
    "transferId" TEXT NOT NULL,
    "stage" INTEGER NOT NULL,
    "role" "Role" NOT NULL,
    "level" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "scopeId" TEXT,
    "approverId" TEXT,
    "approverName" TEXT,
    "decision" "ApprovalDecision" NOT NULL DEFAULT 'PENDING',
    "comment" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transfer_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transfer_archives" (
    "id" TEXT NOT NULL,
    "transferId" TEXT NOT NULL,
    "studentUserId" TEXT NOT NULL,
    "fromSchoolId" TEXT NOT NULL,
    "toSchoolId" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "snapshotHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transfer_archives_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "school_registrations_schoolId_admissionNumber_key" ON "school_registrations"("schoolId", "admissionNumber");
CREATE INDEX "school_registrations_studentUserId_status_idx" ON "school_registrations"("studentUserId", "status");
CREATE INDEX "school_registrations_schoolId_idx" ON "school_registrations"("schoolId");
CREATE INDEX "school_registrations_transferId_idx" ON "school_registrations"("transferId");

-- CreateIndex
CREATE UNIQUE INDEX "school_sequences_schoolId_year_key" ON "school_sequences"("schoolId", "year");

-- CreateIndex
CREATE UNIQUE INDEX "transfer_requests_openKey_key" ON "transfer_requests"("openKey");
CREATE INDEX "transfer_requests_fromSchoolId_status_idx" ON "transfer_requests"("fromSchoolId", "status");
CREATE INDEX "transfer_requests_toSchoolId_status_idx" ON "transfer_requests"("toSchoolId", "status");
CREATE INDEX "transfer_requests_studentUserId_idx" ON "transfer_requests"("studentUserId");
CREATE INDEX "transfer_requests_status_idx" ON "transfer_requests"("status");

-- CreateIndex
CREATE UNIQUE INDEX "transfer_approvals_transferId_stage_key" ON "transfer_approvals"("transferId", "stage");
CREATE INDEX "transfer_approvals_transferId_idx" ON "transfer_approvals"("transferId");
CREATE INDEX "transfer_approvals_decision_idx" ON "transfer_approvals"("decision");

-- CreateIndex
CREATE UNIQUE INDEX "transfer_archives_transferId_key" ON "transfer_archives"("transferId");
CREATE INDEX "transfer_archives_fromSchoolId_idx" ON "transfer_archives"("fromSchoolId");
CREATE INDEX "transfer_archives_studentUserId_idx" ON "transfer_archives"("studentUserId");

-- AddForeignKey
ALTER TABLE "school_registrations" ADD CONSTRAINT "school_registrations_studentUserId_fkey"
    FOREIGN KEY ("studentUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_approvals" ADD CONSTRAINT "transfer_approvals_transferId_fkey"
    FOREIGN KEY ("transferId") REFERENCES "transfer_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_archives" ADD CONSTRAINT "transfer_archives_transferId_fkey"
    FOREIGN KEY ("transferId") REFERENCES "transfer_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill one registration per existing learner, using their current school.
-- The learner's existing index number is kept as the legacy admission number.
INSERT INTO "school_registrations" (
    "id", "studentUserId", "schoolId", "schoolName", "admissionNumber", "admittedAt", "status"
)
SELECT
    md5('reg:' || u."id"),
    u."id",
    u."schoolId",
    s."name",
    COALESCE(NULLIF(btrim(st."indexNumber"), ''), 'LEGACY-' || upper(substr(md5(u."id"), 1, 8))),
    COALESCE(u."createdAt", CURRENT_TIMESTAMP),
    'ACTIVE'
FROM "users" u
JOIN "students" st ON st."userId" = u."id"
JOIN "schools" s ON s."id" = u."schoolId"
WHERE u."role" = 'STUDENT'
  AND u."schoolId" IS NOT NULL
ON CONFLICT DO NOTHING;

-- The archive is append-only. No UPDATE and no DELETE, ever.
CREATE OR REPLACE FUNCTION jokpe_block_archive_mutation()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'transfer_archives is append-only: the source footprint cannot be changed or erased';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "transfer_archives_immutable" ON "transfer_archives";
CREATE TRIGGER "transfer_archives_immutable"
BEFORE UPDATE OR DELETE ON "transfer_archives"
FOR EACH ROW EXECUTE FUNCTION jokpe_block_archive_mutation();
