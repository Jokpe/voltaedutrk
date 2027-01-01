-- Control Room scale: indexes + precomputed snapshot table.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Snapshot holds precomputed national/region/school analytics so the Control Room
-- does not scan large fact tables on every request.
CREATE TABLE IF NOT EXISTS "control_room_snapshots" (
  "key" TEXT NOT NULL DEFAULT 'GLOBAL',
  "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "totals" JSONB NOT NULL,
  "topRegions" JSONB NOT NULL,
  "bestSchool" JSONB,
  CONSTRAINT "control_room_snapshots_pkey" PRIMARY KEY ("key")
);

-- User/activity indexes for control-room and admin lookups.
CREATE INDEX IF NOT EXISTS "users_role_lastLoginAt_idx" ON "users"("role", "lastLoginAt");
CREATE INDEX IF NOT EXISTS "users_lastLoginAt_idx" ON "users"("lastLoginAt");
CREATE INDEX IF NOT EXISTS "users_regionId_lastLoginAt_idx" ON "users"("regionId", "lastLoginAt");
CREATE INDEX IF NOT EXISTS "users_classId_idx" ON "users"("classId");
CREATE INDEX IF NOT EXISTS "users_approvalStatus_role_idx" ON "users"("approvalStatus", "role");
CREATE INDEX IF NOT EXISTS "users_name_trgm_idx" ON "users" USING gin (lower("name") gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "users_email_trgm_idx" ON "users" USING gin (lower("email") gin_trgm_ops);

-- Fact table indexes for time-window analytics.
CREATE INDEX IF NOT EXISTS "scores_updatedAt_idx" ON "scores"("updatedAt");
CREATE INDEX IF NOT EXISTS "scores_studentId_updatedAt_idx" ON "scores"("studentId", "updatedAt");
CREATE INDEX IF NOT EXISTS "attendance_date_idx" ON "attendance"("date");
CREATE INDEX IF NOT EXISTS "attendance_studentId_date_idx" ON "attendance"("studentId", "date");
CREATE INDEX IF NOT EXISTS "game_plays_createdAt_idx" ON "game_plays"("createdAt");

-- Invite/admin indexes.
CREATE INDEX IF NOT EXISTS "invites_status_expiresAt_createdAt_idx" ON "invites"("status", "expiresAt", "createdAt");

-- Area suspension/search indexes.
CREATE INDEX IF NOT EXISTS "regions_suspendedAt_idx" ON "regions"("suspendedAt");
CREATE INDEX IF NOT EXISTS "districts_suspendedAt_idx" ON "districts"("suspendedAt");
CREATE INDEX IF NOT EXISTS "schools_districtId_idx" ON "schools"("districtId");
CREATE INDEX IF NOT EXISTS "schools_suspendedAt_idx" ON "schools"("suspendedAt");
CREATE INDEX IF NOT EXISTS "districts_name_trgm_idx" ON "districts" USING gin (lower("name") gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "schools_name_trgm_idx" ON "schools" USING gin (lower("name") gin_trgm_ops);
