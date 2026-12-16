# Dependency and framework migration notes

## Current baseline

- Next.js 15 App Router, React 19, TypeScript 5.9
- Prisma 6.16 with PostgreSQL
- NextAuth v4 credentials provider, bcryptjs
- Tailwind CSS 3.4, PostCSS, Autoprefixer
- ESLint 9 flat config with `eslint-config-next` 15

## Do not combine these upgrades in one release

1. **Prisma 6 → 7:** regenerates the client and may change generated imports. Run
   `prisma validate`, `prisma generate`, `npm run typecheck` and a migration dry run against a
   copy of production before shipping.
2. **Next 15 → 16:** re-check async `searchParams`/`params`, Server Action signatures, caching
   defaults and the standalone output. Re-run the full smoke suite.
3. **NextAuth v4 → Auth.js v5:** session/JWT callbacks and `getServerSession` differ. Keep live
   scope in `src/lib/session-state.ts` so the JWT remains only proof of identity.
4. **Tailwind 3 → 4:** the PostCSS plugin and theme tokens change. Snapshot key pages first.

## Safe upgrade procedure

```bash
npm audit --omit=dev
npm install <package>@<target>
npm run lint
npm run typecheck
npx prisma validate
npm run test:rbac
npm run build
```

Then deploy to an isolated environment with a restored production-shaped database and run the
smoke scripts before promoting.

## Known audit output at this baseline

`npm install` reports transitive advisories. Review `npm audit --json` before each release; do
not run `npm audit fix --force` blindly because it can force major-version upgrades.

## Please confirm

pin the exact hosted Node version and database engine version used in staging/production so
dependency upgrades can be tested against the same runtime.
