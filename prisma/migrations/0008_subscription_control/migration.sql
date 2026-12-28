-- Developer-controlled subscription switches (global + per student).
-- Overrides are independent of payment history and take effect immediately.

-- CreateEnum
CREATE TYPE "SubscriptionOverride" AS ENUM ('NONE', 'FORCE_ON', 'FORCE_OFF');

-- CreateTable
CREATE TABLE "subscription_control" (
    "key" TEXT NOT NULL DEFAULT 'GLOBAL',
    "forceEnabled" BOOLEAN,
    "reason" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscription_control_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "student_subscription_overrides" (
    "userId" TEXT NOT NULL,
    "override" "SubscriptionOverride" NOT NULL DEFAULT 'NONE',
    "reason" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_subscription_overrides_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "student_subscription_overrides_override_idx" ON "student_subscription_overrides"("override");

-- AddForeignKey
ALTER TABLE "student_subscription_overrides" ADD CONSTRAINT "student_subscription_overrides_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
