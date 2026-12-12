-- Password reset: one-time tokens, reset-request throttling and the user
-- session counter that retires older logins after a password change.
--
-- This migration is applied automatically by `prisma migrate deploy`.
-- It is also safe to run by hand; the standalone copy lives at
-- `deploy/password-reset.sql` (that copy is idempotent, so do not run both
-- against the same database).

-- 1. Users get a session counter so a password change retires old logins.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- 2. One-time reset links. Only the SHA-256 hash of the token is stored.
CREATE TABLE IF NOT EXISTS "password_reset_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "password_reset_tokens_tokenHash_key"
    ON "password_reset_tokens"("tokenHash");

CREATE INDEX IF NOT EXISTS "password_reset_tokens_userId_usedAt_idx"
    ON "password_reset_tokens"("userId", "usedAt");

CREATE INDEX IF NOT EXISTS "password_reset_tokens_expiresAt_idx"
    ON "password_reset_tokens"("expiresAt");

-- 3. Durable rate-limit buckets for reset requests.
CREATE TABLE IF NOT EXISTS "auth_throttles" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "windowEnd" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "auth_throttles_pkey" PRIMARY KEY ("key")
);

CREATE INDEX IF NOT EXISTS "auth_throttles_windowEnd_idx"
    ON "auth_throttles"("windowEnd");

-- 4. Foreign keys. Plain ALTER statements keep Prisma's schema search path.
ALTER TABLE "password_reset_tokens"
    ADD CONSTRAINT "password_reset_tokens_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "password_reset_tokens"
    ADD CONSTRAINT "password_reset_tokens_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
