-- Hardening pass: optional MFA, reliable notification outbox, scheduler lease
-- and database-enforced audit-log integrity.

-- 1. Optional app-based second factor for accounts that enable it.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mfaEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mfaSecret" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mfaEnrolledAt" TIMESTAMP(3);

-- 2. Transfer notifications are queued with the state change, not best-effort.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'OutboxStatus') THEN
    CREATE TYPE "OutboxStatus" AS ENUM ('PENDING', 'SENT', 'SKIPPED', 'FAILED');
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS "notification_outbox" (
    "id" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "recipientId" TEXT,
    "recipientEmail" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "html" TEXT NOT NULL,
    "status" "OutboxStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_outbox_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "notification_outbox_eventKey_key"
    ON "notification_outbox"("eventKey");
CREATE INDEX IF NOT EXISTS "notification_outbox_status_nextAttemptAt_idx"
    ON "notification_outbox"("status", "nextAttemptAt");

-- 3. Cross-instance lease for the due-transfer runner.
CREATE TABLE IF NOT EXISTS "job_locks" (
    "key" TEXT NOT NULL,
    "lockedUntil" TIMESTAMP(3),
    "lastRunAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_locks_pkey" PRIMARY KEY ("key")
);
INSERT INTO "job_locks" ("key") VALUES ('due_transfers')
    ON CONFLICT ("key") DO NOTHING;
INSERT INTO "job_locks" ("key") VALUES ('notification_outbox')
    ON CONFLICT ("key") DO NOTHING;

-- 4. Audit rows are evidence: no updates, no deletes, even by an admin.
CREATE OR REPLACE FUNCTION jokpe_block_audit_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_logs_immutable ON "audit_logs";
CREATE TRIGGER audit_logs_immutable
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION jokpe_block_audit_mutation();

-- 5. Defensive transfer invariants. The +1 allows the runner's atomic claim
-- before completeTransfer resets the stage to the final signature.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'transfer_requests_total_stages_check'
  ) THEN
    ALTER TABLE "transfer_requests"
      ADD CONSTRAINT "transfer_requests_total_stages_check" CHECK ("totalStages" > 0);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'transfer_requests_current_stage_check'
  ) THEN
    ALTER TABLE "transfer_requests"
      ADD CONSTRAINT "transfer_requests_current_stage_check"
      CHECK ("currentStage" >= 0 AND "currentStage" <= "totalStages" + 1);
  END IF;
END
$$;

