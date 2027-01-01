# Jokpe EduTrk - production readiness

This is the operator runbook for the hardened source in this repository. It describes the
controls that are implemented and the checks that must be completed for a real deployment.

## Required configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. Use a role with migration rights for the migrator only. |
| `NEXTAUTH_URL` | Public origin, no trailing slash. |
| `NEXTAUTH_SECRET` | At least 32 random characters. Production refuses to start without it. |
| `NEXT_PUBLIC_APP_URL` | Public origin used in invite/reset links. |
| `NEXT_PUBLIC_SITE_URL` | Public origin used in generated GES websites. |
| `SERVER_ACTION_ORIGINS` | Optional comma-separated extra origins allowed to call Server Actions behind a reverse proxy. |
| `TRANSFER_CRON_SECRET` | At least 16 characters; protects `/api/transfers/due`. |
| `MFA_ENCRYPTION_KEY` | 32-byte key (base64 or hex) for TOTP secrets at rest. Set before enabling MFA. |

Optional:

- `RESEND_API_KEY` + `MAIL_FROM`, or `EMAIL_WEBHOOK_URL` + optional `EMAIL_WEBHOOK_TOKEN`, for
  self-service password-reset delivery. Without either, admin-generated links still work and
  outbox mail is marked `SKIPPED`.
- `NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS=true` only for an isolated training deployment. Never set it in public.

Copy `.env.example` and keep real values out of source control.

## Schema and migrations

Apply reviewed migrations in order:

```bash
prisma migrate deploy
```

Migrations `0001_initial` through `0009_control_room_scale` must all be present.
`0004_hardening` adds MFA columns, the notification outbox, job locks,
append-only audit triggers and transfer integrity constraints; `0005`-`0008` add
self-registration, direct MoMo billing, class-level Arcade games and developer
subscription switches; `0009` adds the Control Room snapshot table and indexes
(enable the `pg_trgm` extension). Do not use `db push` on a deployed database.

Back up PostgreSQL immediately before each migration and verify the backup can be restored.

## Deployment sequence

1. Build with `npm run build` and start with `npm run start` (standalone output is supported).
2. Run `prisma migrate deploy` as a separate migration job before starting the new app image.
3. Confirm `GET /api/health` reports database connectivity and no missing required env vars.
4. Call the boundary runner daily:

   ```bash
   curl -X POST "https://<host>/api/transfers/due" \
     -H "Authorization: Bearer $TRANSFER_CRON_SECRET"
   ```

   The response includes `transfers` and `outbox` results. Job locks make repeat calls safe.

5. Terminate old sessions after a role/geography change; live scope refresh happens on the next
   request, but forcing sign-out removes stale client state.

## Security controls in place

- Password policy: 8-128 characters, at least three of lowercase, uppercase, number and symbol.
  The seeded demo password `Volta123!` remains valid.
- Fail-closed NextAuth secret in production; dev-only fallback outside production.
- Hashed per-user/IP login throttling backed by `AuthThrottle`.
- Live DB session state wins over JWT claims (role, geography, class/child links, suspension,
  name/email/emoji, `sessionVersion`).
- Strict parent-chain RBAC and school tenancy in `src/lib/access.ts` and `src/lib/scope.ts`.
- Upload signature/MIME sniffing; `next.config.ts` security headers; custom error/not-found pages.
- Network resilience: no external font CDN on any page, Server Actions accept the configured
  public origins behind a reverse proxy (`SERVER_ACTION_ORIGINS`), submit buttons show a live
  "Working..." pending state, and interrupted connections surface a retry banner instead of
  silently dead clicks. The Control Room shows all paused areas plus up to 60 search matches
  rather than rendering every school on one page, pauses its 60-second auto-refresh while
  an admin is typing or submitting a form, and limits location pickers on the People page
  to 200 searchable matches instead of loading thousands of options.
- MFA secrets encrypted at rest; admins can reset a lost device.
- Append-only audit log trigger; transfer archive SHA-256 verification.
- Scoped CSV exports and dry-run/commit CSV import with row-level validation.

## Transfer invariants

- Approval is signature-based and atomic; two officers cannot claim the same stage.
- Final approval before a boundary leaves the request `PENDING` with
  `currentStage = totalStages` and label "Approved - awaiting term start".
- `applyDueTransfers()` completes it only on 1 September, 1 January or 1 April.
- The source footprint is archived and immutable; the destination gets a fresh admissions ID.
- Parents are not auto-moved; the destination school and requester are notified through outbox.

## Verification gate

Run and record these before release:

```bash
npm run lint
npm run typecheck
npx prisma validate
npm run test:rbac
npm run build
```

With local DB and app running:

```bash
npm run test:suspension
npm run test:subscription
npm run test:buttons
npm run smoke:login
npm run smoke:pages
npm run smoke:rebrand
```

## Known deployment gaps to close with the environment owner

- Confirm the staging/production host, domain and isolated database/bucket before release.
- Supply real email credentials and send one live reset email to verify delivery.
- Confirm PostgreSQL backups and test a restore.
- Confirm uploads volume persistence.
- This source has been statically checked; production/live-mail verification is pending until a
  staging environment is provided.
