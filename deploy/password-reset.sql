-- Password reset schema for an existing Jokpe EduTrk database.
-- Safe to run more than once. This is the manual alternative to the Prisma
-- migration `0002_password_reset`; use one path, not both.
--
--   psql "$DATABASE_URL" -f deploy/password-reset.sql
--
-- If this script has already run, also record the equivalent migration:
--   npx prisma migrate resolve --applied 0002_password_reset
--
-- Preferred path for a database created with `prisma db push`:
--   npx prisma migrate resolve --applied 0001_initial
--   npx prisma migrate deploy
--
-- (A brand-new database needs no manual SQL; `prisma migrate deploy` creates it.)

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

-- 4. Foreign keys (added only when they are missing).
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'password_reset_tokens_userId_fkey'
    ) THEN
        ALTER TABLE "password_reset_tokens"
            ADD CONSTRAINT "password_reset_tokens_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'password_reset_tokens_createdById_fkey'
    ) THEN
        ALTER TABLE "password_reset_tokens"
            ADD CONSTRAINT "password_reset_tokens_createdById_fkey"
            FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
