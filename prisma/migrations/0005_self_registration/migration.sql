-- Student self-registration and administrator approval workflow.
-- Existing accounts keep their ADMIN source and APPROVED status by default.

-- CreateEnum
CREATE TYPE "RegistrationSource" AS ENUM ('ADMIN', 'INVITE', 'SELF');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "users" ADD COLUMN "registrationSource" "RegistrationSource" NOT NULL DEFAULT 'ADMIN';
ALTER TABLE "users" ADD COLUMN "approvalStatus" "ApprovalStatus" NOT NULL DEFAULT 'APPROVED';
ALTER TABLE "users" ADD COLUMN "approvedAt" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "approvedById" TEXT;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
