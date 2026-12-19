-- Direct mobile-money billing for 30-day student subscriptions.
-- Provider credentials live only in environment variables; no wallet or card
-- details are stored here.

-- CreateEnum
CREATE TYPE "MoMoNetwork" AS ENUM ('MTN', 'TELECEL', 'AIRTELTIGO');

-- CreateEnum
CREATE TYPE "MoMoPaymentStatus" AS ENUM ('PENDING', 'INITIATED', 'PAID', 'FAILED', 'EXPIRED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'CANCELLED', 'REFUNDED');

-- CreateTable
CREATE TABLE "momo_payments" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "network" "MoMoNetwork" NOT NULL,
    "phone" TEXT NOT NULL,
    "amountPesewas" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'GHS',
    "status" "MoMoPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "providerReference" TEXT,
    "providerStatus" TEXT,
    "failureReason" TEXT,
    "initiatedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "momo_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_subscriptions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "plan" TEXT NOT NULL DEFAULT 'MONTHLY_30_DAYS',
    "amountPesewas" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'GHS',
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "paymentId" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_events" (
    "id" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "provider" "MoMoNetwork" NOT NULL,
    "paymentId" TEXT,
    "kind" TEXT NOT NULL,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "momo_payments_reference_key" ON "momo_payments"("reference");
CREATE INDEX "momo_payments_userId_createdAt_idx" ON "momo_payments"("userId", "createdAt");
CREATE INDEX "momo_payments_status_expiresAt_idx" ON "momo_payments"("status", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "student_subscriptions_userId_key" ON "student_subscriptions"("userId");
CREATE UNIQUE INDEX "student_subscriptions_paymentId_key" ON "student_subscriptions"("paymentId");
CREATE INDEX "student_subscriptions_status_endsAt_idx" ON "student_subscriptions"("status", "endsAt");

-- CreateIndex
CREATE UNIQUE INDEX "payment_events_eventKey_key" ON "payment_events"("eventKey");
CREATE INDEX "payment_events_provider_createdAt_idx" ON "payment_events"("provider", "createdAt");

-- AddForeignKey
ALTER TABLE "momo_payments" ADD CONSTRAINT "momo_payments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_subscriptions" ADD CONSTRAINT "student_subscriptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_subscriptions" ADD CONSTRAINT "student_subscriptions_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "momo_payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "momo_payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
