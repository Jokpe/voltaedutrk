# Operations runbook

## Local development

```bash
npm install
npm run db:local          # terminal 1: embedded PostgreSQL on 5432
npm run db:setup          # push schema + seed Volta-first demo data
npm run dev               # terminal 2
```

Prisma CLI reads `.env`, not `.env.local`. If the database URL is only in `.env.local`, prefix
commands:

```powershell
$env:DATABASE_URL="postgresql://volta:volta_dev_password@localhost:5432/volta_edu?schema=public"
npx prisma validate
```

Demo password: `Volta123!`. Demo credential panels are hidden in production unless
`NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS=true`.

## Migration job

```bash
DATABASE_URL="<production-url>" prisma migrate deploy
```

Migration order: `0001_initial` → `0002_password_reset` → `0003_transfers` →
`0004_hardening`. Never edit an applied migration.

## Cron / recurring jobs

`POST /api/transfers/due` with `Authorization: Bearer $TRANSFER_CRON_SECRET`:

1. Claims the `due_transfers` DB lease.
2. Applies due transfers at the Sept/Jan/Apr boundary.
3. Claims the `notification_outbox` lease and delivers up to 25 queued messages.
4. Releases both leases in `finally`.

Manual retry is safe. `processOutbox()` marks mail `SKIPPED` when no provider is configured,
`FAILED` after 8 attempts, and otherwise leaves rows `PENDING` with exponential backoff.

## People import/export

- Export: `GET /api/export/users?q=<text>` and `GET /api/export/transfers?q=<text>`. Both are
  scoped to the signed-in user's chain and write an audit entry.
- Import: `/manage/users` → “Import accounts from CSV”. Download the template, fill it, run
  **Dry run**, review line-numbered errors, then **Commit**. Commit is all-or-nothing.
- CSV columns: `role,name,email,password,regionId,districtId,circuitId,schoolId,classId,classIds,childIds,emoji,phone`.
  Multiple class/child IDs use `;` or `|`. Blank area columns inherit the caller's area.

## Transfer support

- Full transfer list: `/transfers`. Archive detail: `/transfers/archive/[id]` with SHA-256 check.
- A `COMPLETED` row without an archive raises an integrity warning. Treat it as an incident.
- Do not edit `TransferArchive` rows; the `transfer_archives_immutable` trigger blocks changes.

## Backup and restore

- Take a logical PostgreSQL backup before migrations and before bulk imports.
- Verify the backup by restoring to an isolated database and running `prisma migrate status`.
- Back up `public/uploads/` separately; it is not in PostgreSQL.

## Incident checklist

1. Capture the audit log entry and request ID.
2. Check `/api/health` and DB connectivity.
3. Check `JobLock` rows for stale leases (`lockedUntil` in the future with no active worker).
4. Check `NotificationOutbox` for `FAILED` rows and inspect `lastError`.
5. For auth issues, confirm `NEXTAUTH_SECRET`, `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL`.
