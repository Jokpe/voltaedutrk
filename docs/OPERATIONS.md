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
`0004_hardening` → `0005_self_registration` → `0006_billing`. Never edit an applied migration.

## Cron / recurring jobs

`POST /api/transfers/due` with `Authorization: Bearer $TRANSFER_CRON_SECRET`:

1. Claims the `due_transfers` DB lease.
2. Applies due transfers at the Sept/Jan/Apr boundary.
3. Claims the `notification_outbox` lease and delivers up to 25 queued messages.
4. Releases both leases in `finally`.

Manual retry is safe. `processOutbox()` marks mail `SKIPPED` when no provider is configured,
`FAILED` after 8 attempts, and otherwise leaves rows `PENDING` with exponential backoff.

## Student mobile-money subscriptions

Students alone can open `/subscribe`. The pass is a one-time 30-day entitlement;
core learning, results and attendance remain free. By default only the Arcade is
gated. Set `SUBSCRIPTION_GATE_ALL_STUDENTS=true` only after institutional approval
to gate every student page and server action.

The Developer / Super Admin can switch subscriptions ON or OFF at any time from
the **Nuclear Control Room → 📱 Subscription switches**:

- **All students**: `ALL_ON` grants every student access with no payment;
  `ALL_OFF` blocks access even for paid passes; `NORMAL` restores paid 30-day passes.
- **Individual student**: `FORCE_ON`, `FORCE_OFF` or `Reset` for one learner,
  searchable by name or email.
- **Precedence**: area suspension → per-student override → all-students switch →
  paid pass. Every toggle is recorded in the audit log and takes effect on the
  next page load or server action, without re-login. Mobile-money payments are
  refused while the developer has switched access ON or OFF. Run
  `npm run test:subscription` against the local DB and built server to verify
  the precedence chain end-to-end.

Networks are MTN MoMo, Telecel Cash and AirtelTigo Money. MTN uses the official
Collections API (`/collection/token/` → `/collection/v1_0/requesttopay` → status
check). Telecel and AirtelTigo are merchant-onboarded APIs: their base URL, API
key and exact paths come from the provider and are read from env vars — see
`.env.example`. No wallet numbers are stored in full; only a masked form is kept.

Required env:

```bash
SUBSCRIPTION_PRICE_PESEWAS=1000        # GHS 10.00
MOMO_CALLBACK_SECRET=<16+ chars>
MTN_MOMO_API_USER=...
MTN_MOMO_API_KEY=...
MTN_MOMO_SUBSCRIPTION_KEY=...
MTN_MOMO_TARGET_ENVIRONMENT=mtnghana
SUBSCRIPTION_CRON_SECRET=<16+ chars>
```

Flow:

1. `startPayment` creates a `MoMoPayment` with our own reference, then asks the
   network to prompt the payer. A failed network call marks the row `FAILED`.
2. The network posts to `/api/payments/callback/{mtn|telecel|airteltigo}` with
   `?key=$MOMO_CALLBACK_SECRET`. The callback is **only a hint**: the handler
   re-queries the network before activating anything.
3. `markPaid()` is idempotent (`PaymentEvent.eventKey` + unique
   `StudentSubscription.paymentId`) and writes an audit row plus an outbox email.
4. `/api/payments/status` is a scoped polling endpoint for the waiting page.
5. `POST /api/subscriptions/expire` (Bearer `SUBSCRIPTION_CRON_SECRET`) marks
   expired passes and stale payment requests. Run it daily; it also flushes the
   notification outbox. It uses the shared `JobLock` table.

Before enabling live collection, confirm the price, what the pass unlocks, and
that charging student accounts (many are minors) is authorised. Parent/guardian
consent should be obtained separately.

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
