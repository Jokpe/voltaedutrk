# JOKPE EDUTRK — School Management Platform 🇬🇭

A colourful, child-friendly school management platform shaped around the **Ghana Education Service** structure. Built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma**, **PostgreSQL** and **NextAuth** (credentials + bcrypt).

> **Volta Region is prioritised**: it is the first region in the seed data and holds the main demo school, district and circuit.
>
> **Every admin sees their own place**: the sidebar, dashboard and page headers display the signed-in user's real region / district / circuit / school names — never someone else's.

## The chain of command

```
Developer / Super Admin  👑   everything
└─ Region Admin          🌍   all Districts in their Region
   └─ District Admin     🏙️   all Circuits in their District
      └─ Circuit Admin   🧭   all Schools in their Circuit
         └─ School Admin 🏫   Teachers, Students, Classes in their School
            └─ Teacher   👩‍🏫   Scores, Attendance, Assignments
               └─ Student 🧒  Results, Resources, Games
                  └─ Parent 👨‍👩‍👧  Views their child's progress
```

**Golden rule:** a user can only see and manage data **below** them. A Region Admin can never see another Region; a School Admin can never see another School. This is enforced in three places:

1. `src/middleware.ts` + `src/lib/access.ts` — edge RBAC: wrong role → **403**, cross-tenant `?districtId=` / `/manage/districts/:id` → **403**, no session → login redirect.
2. `src/lib/scope.ts` — Prisma `where` builders derived from the session scope (never a blank `findMany()` on tenant data).
3. `src/lib/guards.ts` + `src/lib/roles.ts` — route guards and `canManage`, which is strictly *below*, never equal.
4. `src/app/actions.ts` — every mutation re-reads the session, re-checks ancestors and refuses cross-tenant ids. Every change writes an audit log entry.

### PROMPT 1 — Database + Auth (implemented)

**Tables** (Prisma model → SQL table): `User`→`users`, `Region`→`regions`, `District`→`districts`, `Circuit`→`circuits`, `School`→`schools`, `SchoolClass`→`classes`, `Subject`→`subjects`, `Student`→`students`, `Teacher`→`teachers`, `Enrollment`→`enrollments`, `Score`→`scores`, `Attendance`→`attendance` (plus `teacher_classes`, `parent_students`, `assignments`, `submissions`, `resources`, `announcements`, `audit_logs`).

- Every `User` carries `role`, `regionId`, `districtId`, `circuitId` and `schoolId`.
- Foreign keys enforce the tree: `School.circuitId → circuits.id → districts.id → regions.id`.
- `Student` and `Teacher` are 1:1 profile tables keyed by `userId` (the auth identity); `Enrollment` links a learner profile to a class for an academic year.
- **Auth:** NextAuth credentials provider + bcrypt hashes. The geographic scope and role are written into the JWT at sign-in and read by both middleware and server pages.
- **403 middleware:** `src/middleware.ts` reads the JWT with `getToken` and calls the pure `evaluateAccess()` function. A District Admin requesting `?districtId=<someone else>` (or a foreign district id in the path) receives a real **HTTP 403** with a friendly blocked page — not a silent redirect. Role mismatches get the same 403; unauthenticated requests go to `/login`.
- **Seed:** 1 Developer (`super@jokpe-edu.gov.gh`), all **16 Ghana regions** (Volta first), sample districts / circuits / schools, the full demo hierarchy, learner & teacher profiles, enrollments, scores, attendance and announcements.

Verify the boundary rules without a database:

```bash
npm run test:rbac   # 72 RBAC + 17 school-rule + 29 transfer + 12 invite + 18 website + 17 resource + 43 arcade + 23 control checks
```

### PROMPT 2 — The Nuclear Invite System (implemented)

One link grows the GES family tree. Each admin can only invite the role **directly below** them:

```
Developer 👑  ──invite──>  Region Admin 🌍  ──>  District Admin 🏙️
      ──>  Circuit Admin 🧭  ──>  School Admin 🏫  ──>  Teacher 👩‍🏫
```

- **Generate:** the dashboard shows a `🔗 Invite …` button; `/invites` lets the admin choose which district / circuit / school to hand over, optionally type an email and a note, and produces a unique 6-character link like `/join/district/HOH9DC` with a Copy button and ready-to-send `mailto:`.
- **Register:** `/join/[role]/[token]` is public (middleware allows it). The token proves authority: the account is created with that role and the inviter's geo scope automatically, then the user is signed straight into the dashboard. Email-specific links only accept that address.
- **Expiry + control:** links last 7 days, can be deactivated by their creator (or a developer), and display **Pending / Accepted / Expired / Deactivated** — expiry is derived from the timestamp, so old links change status on their own.
- **Family tree:** `/invites` renders a nested "who invited who" tree, counts by status, a full link table, and the admin's own invite line. Only invites created inside the viewer's area are visible.
- **Seeded demo links** (all pending, password for new accounts is chosen on the join page): `VOLOTI` (Region), `HOH9DC` (District), `HOC5CC` (Circuit), `HCS3SC` (School), `JKP7TC` (Teacher, locked to `new.teacher@jokpe-edu.gov.gh`).

The link base URL comes from `NEXT_PUBLIC_APP_URL` (see `.env.example`) — set it to your real domain in production. No external email service is required: email invites open the visitor's mail app with the link prefilled.

### Password reset (implemented)

Forgotten passwords use **one-time links**, never a password sent by email or typed by an admin.

- **Self-service:** `/forgot-password` emails a reset link. Add a `RESEND_API_KEY` (or point `EMAIL_WEBHOOK_URL` at any HTTPS email bridge) and set `MAIL_FROM`. The response is identical for real and unknown addresses, so the form cannot be used to discover who has an account.
- **Admin-assisted:** on **People**, a manager sees a 🔑 button next to everyone below them. It generates the same one-time link for the admin to hand over privately. The admin never sees or chooses the final password. This works even when the school has no email.
- **Safety:** tokens are 256-bit random values; only their SHA-256 hash is stored. A link is single-use and expires after **45 minutes**. Creating a new link cancels older unused links for that person. Requests are rate-limited per email, per IP and per link. Every request, link and completed reset is written to the audit log.
- **Sessions:** a completed reset increments `User.sessionVersion`, so every older browser/device is signed out immediately (no waiting for the 12-hour JWT to expire).
- **Lockout recovery:** `npm run admin:reset -- --email super@jokpe-edu.gov.gh` prints a one-time link on the server console. It never prints or sets a password.

Existing databases need the two new tables and the `User.sessionVersion` column. Development databases can apply them with `npm run db:push`; production databases should apply the reviewed migrations in `prisma/migrations` (the same additive SQL is in `deploy/password-reset.sql`).

### Student transfers (implemented)

A learner can move to another school in the same circuit, another circuit or district, or another region — with the whole record following the learner and an unerasable footprint staying behind.

- **Where it starts:** the releasing school's headteacher opens **Transfers → New transfer request**, picks one of their own learners, searches the whole country for the destination school, chooses the class and a **term/year boundary** (1 September, 1 January or 1 April).
- **Durable identity, fresh school ID:** `User.id` / `Student.id` never change. The school-facing ID is the per-school `SchoolRegistration.admissionNumber`; the source registration is closed as `TRANSFERRED` and the destination issues a brand-new number such as `JCBS002-2027-0001` from an atomic per-school/year counter.
- **Approval matrix:** destination headteacher, then releasing headteacher, then each crossed supervisory level (circuit → district → region), with **both sides signing** when a boundary is crossed and the **lowest common authority** giving the final signature. A cross-region move adds both regions and ends with the Developer / Super Admin.
- **No double-signing:** the request always waits on one stage, and a person who signed an earlier stage cannot sign a later one.
- **Approvals early, move at the boundary:** signatures can be collected before the term ends, but the learner stays at the releasing school. Once every stage is approved the request shows **Approved · awaiting term start** and moves automatically on the selected 1 September / 1 January / 1 April.
- **Atomic completion:** on the boundary the move runs in one transaction — close the old registration/enrolment, open the destination registration/enrolment, move the learner's region/district/circuit/school/class, bump `sessionVersion` (so old cookies expire), seal the archive and close the request.
- **Boundary runner:** `applyDueTransfers()` runs before signed-in pages render and is also exposed at `POST/GET /api/transfers/due` for a scheduler. Protect that endpoint with `TRANSFER_CRON_SECRET` (16+ characters), sent as `Authorization: Bearer <secret>` or `x-transfer-cron-secret`. An atomic claim means concurrent runners process each request only once; a failed move stays scheduled and is retried.
- **Permanent footprint:** `TransferArchive` stores an append-only JSON snapshot of the learner, both schools, every registration, enrolment, score, attendance entry, submission, guardian and approval. A database trigger refuses **every UPDATE and DELETE**, so the releasing school's proof can never be edited or erased.
- **Parents follow the child:** guardian accounts are not moved; results and attendance resolve children from `childIds`, so a parent keeps seeing the child after the move.
- **History stays truthful:** scores and attendance remain attached to the class and school where they were earned; pages label the "earned in" class/school. Learner records can no longer be deleted — deleting a learner with history deactivates the account instead, and classes/schools with transfer history are protected.
- **Files:** `src/lib/transfers.ts` (pure matrix/boundary/ID rules), `src/lib/transfer-runner.ts` (boundary completion), `src/app/transfer-actions.ts`, `src/app/api/transfers/due/route.ts`, `/transfers`, `/transfers/new`, `/transfers/[id]`, `/transfers/archive/[id]`, migration `0003_transfers`.

### PROMPT 3 — School Admin, Teacher & Learner dashboards (implemented)

**School Admin** (`/school` and the four tools linked there):

- Add teachers (with the classes they teach) and add learners (placed in a class and enrolled).
- Create classes from the fixed Ghana ladder: **KG 1 → KG 2 → Basic 1–6 → JHS 1–3 → SHS 1–3**.
- Assign subjects to each class and optionally name the teacher for each subject (`/school/subjects`).
- Promote selected learners to the **immediate next level** only (`/school/promote`); the old enrolment is closed and a new one opened.
- Build a weekly timetable (`/school/timetable`) that learners and teachers can view at `/learning/timetable`.

**Teacher** (`/teaching`):

- **One-click attendance** — tap ✅/❌/⏰ per learner, or "Mark all present" for the whole class in one click.
- **Scores** — enter **Classwork (30%)** and **Exam (70%)**; the total is previewed live and recalculated on the server. Both marks are required.
- **Report cards** — a real downloadable PDF (`jspdf`) with subject breakdown, average and attendance summary, from `/learning/results`.
- **Assignments** — post work, grade submissions, and see class performance charts at `/teaching/performance`.

**Student / Parent**: `/learning/results` (my scores + PDF report card), `/learning/attendance` (my register), `/teaching/assignments` (my homework), `/learning/timetable` (my weekly schedule).

**Tenancy:** every one of these pages and actions starts from the session's `schoolId`. New tables `class_subjects` and `timetable` carry class + school ids, and `scores` now stores `classwork`, `exam` and the computed `value`. Cross-school ids in URLs, forms or page queries are refused with **403** or a server-side error.

### PROMPT 4 — Automatic public websites (implemented)

The moment a **Region**, **District**, **Circuit** or **School** is created, a public website is created with it — no setup step, no external service.

| Level | Public URL | Example |
| --- | --- | --- |
| Region | `/r/<slug>` | `/r/volta` |
| District | `/d/<slug>` | `/d/jokpe-municipal` |
| Circuit | `/c/<slug>` | `/c/jokpe-central` |
| School | `/s/<slug>` | `/s/jokpe-model-school` |

- **Open to everyone:** these routes are public in `src/lib/access.ts` and `src/middleware.ts`, so parents and visitors do not need an account.
- **Every site includes:** a photo hero, About, Headteacher's message, News, Gallery, Contact and a public **Leaderboard** — Top 5 Best Students, Best School Performance and Best Teacher.
- **Child safety:** learner names on the public board are reduced by `shortName()` to a first name plus one initial (`Fafali Sodzi` → `Fafali S.`). Full learner identities and individual scores stay behind login.
- **No-code editor (School Admin):** `/school/site` lets the headteacher upload a logo, hero photo, headteacher photo and gallery images, choose primary/accent colours, change the website address, write About and Headteacher messages, post/delete news and edit contact details. Images are stored locally under `public/uploads` (PNG/JPG/WEBP/GIF, max 5 MB each).
- **One click to view:** every admin gets a **My Public Site** nav link (`/site`) that resolves to their own region/district/circuit/school website using the ids in their session.
- **Single source of truth:** `SiteContent`, `SiteNews` and `SitePhoto` models; `src/lib/site.ts` holds pure slug/URL/privacy helpers; `src/lib/site-data.ts` creates and loads sites and builds the leaderboard.
- **Domain:** set `NEXT_PUBLIC_SITE_URL` in production (falls back to `NEXT_PUBLIC_APP_URL`, then `http://localhost:3000`). No domain is hardcoded.
- **Seed demo:** the main Jokpe Model School site is seeded with news, gallery images, colours and a headteacher message, and every seeded area gets a site automatically.

### PROMPT 5 — Developer Resource Hub (implemented)

The **Developer / Super Admin** can publish learning resources to **every school at once** from `/manage/resources`.

| What the Developer can publish | Details |
| --- | --- |
| 🎧 Audio | MP3 / WAV / OGG / M4A, up to 25 MB |
| 🎬 Video | MP4 / WEBM / MOV, up to 120 MB |
| 📄 PDF | Worksheets and notes, up to 25 MB |
| 🖼️ Photo | PNG / JPG / WEBP / GIF, up to 10 MB |
| 🧠 Quiz | No-code builder with up to 20 multiple-choice questions |
| 🔗 Link | A safe external `https://` resource |

- **Global by design:** developer resources have no `schoolId` and no `classId`, so every school receives them immediately. They are visible to signed-in learners only.
- **Categorised by:** **Class band** (KG, Primary, JHS, SHS — or all classes), **Subject** (English, Maths, Science, etc.) and **Type** (audio, video, PDF, photo, quiz, link).
- **Student phone experience:** `/learning/resources` opens as **“New Resources For You”**, defaulting to the learner's own class band (KG / Primary / JHS / SHS). Parents see their children's bands. Teachers and admins can browse everything.
- **Search & filter:** text search, type, class band and subject filters run on the server.
- **Download for offline:** uploaded files are served from `public/uploads/resources` with a download button, so they can be saved for later. Quizzes play instantly in the page.
- **Likes & comments:** each learner can tap ❤️ once per resource and leave a friendly comment; counts and the latest comments appear on the card.
- **Quiz builder:** `/manage/resources/quiz` lets the Developer add/remove questions, type four options per question and mark the correct answer. Learners see their score immediately and can try again.
- **Safety:** only the Developer can open `/manage/resources`; every like/comment re-checks the resource's school/class tenancy. Comments and learner names are only visible to signed-in users.
- **Seed demo:** a phonics audio, water-cycle video, English PDF, photo, maths link and a Fractions quiz are seeded so the feed is alive on first login.

### PROMPT 6 — The Jokpe Arcade (implemented)

A bright, game-like learner space at `/learning/games`, built for a cheap Android phone on a slow connection.

| Game | How it plays | XP |
| --- | --- | --- |
| ☀️ **Daily Quiz** | 5 shared questions each day, with a perfect-score bonus | up to 60 |
| 🧠 **Maths Memory** | Flip 16 cards to pair 8 sums with their answers | up to 70 |
| 🐝 **Spelling Bee** | Read the clue and tap letters to build 5 words | up to 70 |
| 🔬 **Science Trivia** | 5 questions about plants, animals, water and the body | up to 60 |

- **XP, levels and badges:** every finished round awards XP, levels run from *Little Sprout* to *Mega Star*, and 9 badges reward perfect rounds, streaks and milestones.
- **Avatars:** 9 buddies unlock with XP, from 🐣 at 0 XP to 🐲 at 1200 XP. A learner can switch to any buddy they have unlocked.
- **Leaderboards:** a top-XP board and a daily-quiz board. A learner sees only their own class; parents see their children's classes; staff see their own area. Names are shortened to first name + surname initial.
- **Daily rule:** a Daily Quiz can only be scored once per calendar day, and the server recomputes XP from the shared game rules, so a forged browser score cannot award more than the game maximum.
- **Fast on cheap phones:** all question banks are bundled with the app (no image/audio downloads), the games are small client components, and animations are short Framer Motion transitions that respect reduced data use. The only network call is the final score submission.
- **Safe tenancy:** game profiles and plays belong to the signed-in user; leaderboard queries always start from the class / school / circuit / district / region scope.
- **Not official marks:** arcade XP is separate from school scores and never changes a learner's report card.
- **Seed demo:** six learners have arcade profiles (XP, badges, streaks and avatars), and four have today's Daily Quiz scores on the board. `student1@jokpe-edu.gov.gh` still has today's quiz free to play.

### PROMPT 7 — The Nuclear Control Room (implemented)

The Developer / Super Admin has a dedicated national console at `/manage/control` (☢️ in the sidebar). It is a dark, glowing "reactor" view that is deliberately different from the friendly school pages, and it is fully responsive.

- **Real-time numbers:** Regions, Districts, Circuits, Schools, Teachers and Students appear as big glowing tiles, plus people, active-today, invites, announcements and paused areas. Two charts show the GES family-tree scale and a 30-day region activity ranking; the window refreshes itself every 60 seconds.
- **Most active Region:** an explainable activity index weights recent logins (5), arcade rounds (2), updated marks (4) and attendance entries (1). The winner card explains why it won, and every ranked region shows its share of the leader's score.
- **Highest-performing School:** the average of recorded `Score.value` (the 30/70 total). Schools need at least 3 marks before they can take the crown, so one lucky learner cannot skew the board.
- **Suspend anything:** the suspension bay can pause or restore any Region, District or School with an optional reason. Suspension is reversible and never deletes data. A suspended area is checked live in `requireScope()` and `actions.ts` (so an existing session is blocked on the next page load), at login, and in the middleware path rules. Suspended users land on a friendly `/suspended` page outside the app layout — no redirect loop.
- **Announce to everyone:** the broadcast form creates a truly national `Announcement` (no geo target), so all roles see it, with a `BROADCAST_ANNOUNCEMENT` audit entry.
- **Approve new Regions:** the waiting room lists unapproved regions and approves them with one tap. Create a queued region from the checkbox on `/manage/regions`, or approve the seeded **Savannah Proposed Region** demo.
- **All invite links:** a table of every invite in the country, with role, area, derived status, inviter and the exact `/join/...` path, newest first.
- **Accountability:** every Control Room change writes an audit log entry, shown in the console's recent command log and in the full `/audit` page.

## Quick start

### 1. Start PostgreSQL

**Option A — no Docker or admin install (recommended on Windows):**

```bash
npm install
npm run db:local     # real PostgreSQL inside ./.pgdata on port 5432
```

Keep that terminal open. It uses the same credentials as `docker-compose.yml`, so `.env` works unchanged.

**Option B — Docker:**

```bash
docker compose up -d db
```

(Or point `DATABASE_URL` at any PostgreSQL server you already have.)

### 2. Seed the demo data

```bash
npm run db:setup     # prisma db push + seed demo data
```

### 3. Run the app

In a second terminal:

```bash
npm run dev
```

Open <http://localhost:3000>.

> **Login says “invalid email or password”?** That usually means PostgreSQL is not running, so no demo accounts exist. Start `npm run db:local`, then run `npm run db:setup` once. To check the database and password hash directly, run `npx tsx scripts/check-login.ts`; to test the full browser login flow, run `node scripts/smoke-login.mjs`.

## Demo accounts

Every seeded account uses password **`Volta123!`**. Demo chips are hidden behind **“Need a demo account?”** on the login page, and privileged demos sit under an extra “authorized testers” section.

| Role | Email |
| --- | --- |
| Developer / Super Admin | `super@jokpe-edu.gov.gh` |
| Region Admin (**Volta Region**) | `region@jokpe-edu.gov.gh` |
| District Admin (**Jokpe Municipal**) | `district@jokpe-edu.gov.gh` |
| Circuit Admin (**Jokpe Central**) | `circuit@jokpe-edu.gov.gh` |
| School Admin / Headteacher | `school@jokpe-edu.gov.gh` |
| Teacher | `teacher1@jokpe-edu.gov.gh` |
| Student | `student1@jokpe-edu.gov.gh` |
| Parent | `parent1@jokpe-edu.gov.gh` |
| Region Admin (Greater Accra — isolation test) | `accra-region@jokpe-edu.gov.gh` |

Try logging in as the Volta Region admin and the Greater Accra admin: each sees only their own region's districts, circuits, schools and people.

## Features

- **Landing page** — playful hero, role chain explainer, demo credentials.
- **Role-aware dashboard** — real scoped counts, "your area" breadcrumb with your own place names, quick links, announcements and a GES chain strip that highlights your level.
- **Hierarchy management** — create/delete Regions → Districts → Circuits → Schools with inherited scope.
- **People management** — create users at any role *below* the actor, with scoped location, class assignment, teacher–class links, parent–child links, suspend/reinstate and delete.
- **Classes & subjects** — fixed KG 1 → SHS 3 level ladder, national or school-level subjects, per-class subject assignment and one-step promotion.
- **Student transfers** — multi-level approval (both heads, then circuit → district → region, plus both regions + Developer for cross-region), term-boundary moves, fresh destination student IDs and a permanent append-only footprint at the releasing school.
- **Teaching** — 30/70 score entry, one-click daily attendance, assignments with submissions and grading, class performance charts and real PDF report cards.
- **Learning** — my scores, attendance, assignments and timetable; parent view of children, scoped resources, **New Resources For You** with audio/video/PDF/photo/quiz cards, likes, comments and downloads.
- **The Jokpe Arcade** — a colourful, game-like learner space with Daily Quiz, Maths Memory, Spelling Bee and Science Trivia, plus XP levels, badges, streak tracking, avatar unlocks and privacy-safe class leaderboards.
- **Developer Resource Hub** — Developer-only uploads of audio, video, PDFs, photos, links and no-code quizzes, published to every school and filtered for each learner by class band, with search, likes, comments, downloads and instant quiz scores.
- **Announcements** — national or scoped by region / district / circuit / school, visible only to the right chain.
- **Public websites** — automatic, colourful pages for every region, district, circuit and school, with news, gallery, contact, headteacher message and a privacy-safe leaderboard; School Admins edit theirs from `/school/site`.
- **Profile & audit log** — identity, location chain, personal stats and a trace of every privileged action.
- **Responsive design** — mobile drawer nav, big touch targets, rounded corners, emoji, bright colours, Nunito font with rounded-system fallback.

- **Nuclear Control Room** — Developer-only national dashboard with live charts, most-active region, best-performing school, area suspension, national broadcast, region approval and every invite link.

## Useful scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Prisma generate + production build |
| `npm run typecheck` | TypeScript check |
| `npm run test:rbac` | Verify role + tenant boundary decisions (no DB needed) |
| `npm run test:suspension` | Live test: suspend a region, block its session and login, then restore |
| `npm run smoke:login` | End-to-end login smoke test against the running app |
| `npm run smoke:pages` | Signed-in page smoke test for a learner account |
| `npm run smoke:rebrand` | Verify the Jokpe EduTrk brand, public sites and Control Room |
| `npm run db:push` | Push the Prisma schema without migrations |
| `npm run db:seed` | Re-seed demo data (idempotent upserts) |
| `npm run db:setup` | `db:push` + `db:seed` |
| `npm run db:studio` | Browse data with Prisma Studio |
| `npm run admin:reset -- --email <address>` | Print a one-time password-reset link (server recovery) |

## Production notes

- Set a long random `NEXTAUTH_SECRET` and correct `NEXTAUTH_URL`.
- Replace the demo password and force a password change on first login.
- Put the app behind HTTPS and restrict database network access.
- Set `NEXT_PUBLIC_SITE_URL` to the real public domain so website links display correctly.
- Persist `public/uploads/` on a volume (or swap `saveSiteImage()` / `saveDeveloperFile()` for your object store) so school photos and developer resources survive deployments.
- Use `prisma migrate deploy` with checked-in migrations instead of `db push` for schema changes.
- Set `TRANSFER_CRON_SECRET` and call `POST /api/transfers/due` from a daily scheduler so fully-approved transfers still move on a boundary day when nobody is signed in. The app also runs the same check before signed-in pages render.
- Arcade question banks are bundled for offline play; only the final score submission touches the server. Arcade XP does **not** contribute to official school scores.

## Project layout

```
prisma/schema.prisma      # multi-tenant data model
prisma/seed.ts            # Volta-first GES demo data
src/lib/                  # auth, scope/tenancy, roles, navigation, guards, area names, school/site/resource/arcade rules
src/app/actions.ts        # validated, tenant-checked server actions (sites, resources + arcade XP)
src/app/(app)/            # authenticated dashboards and features
src/app/(app)/learning/games/  # Daily Quiz, Maths Memory, Spelling Bee, Science Trivia
src/app/r|d|c|s/[slug]/   # public Region / District / Circuit / School websites
src/components/games/     # animated arcade cards, games, avatar picker and result panel
src/components/           # playful UI, mobile sidebar, ResourceCard, QuizPlayer, QuizBuilder, PublicSite
public/site/              # default hero, logo and gallery illustrations
public/uploads/           # School Admin images and Developer resources (created at runtime)
```

## Hardening, migration and operations

- **Migrations:** `prisma/migrations/0001_initial` through `0004_hardening` are the reviewed path. Use `prisma migrate deploy`, never `db push`, on staging/production. `0003_transfers` is preserved.
- **Auth:** production fails closed without a strong `NEXTAUTH_SECRET`. Login throttling hashes the user/IP key; session scope is rebuilt from live DB state on every request. Optional TOTP MFA is encrypted at rest and can be reset by an admin.
- **Demo accounts:** the credential panel and home-page demo password are hidden in production unless `NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS=true`. Never enable it on a public deployment.
- **Transfers:** approvals are atomic, archives are hash-verified, and boundary application uses a DB lease. Fully approved transfers remain `PENDING` until 1 September / 1 January / 1 April; source history is never rewritten.
- **Jobs:** call `POST /api/transfers/due` daily with `Authorization: Bearer $TRANSFER_CRON_SECRET`. The same endpoint drains the notification outbox; no email credentials are required for the app to function.
- **Bulk people:** `/manage/users` supports dry-run and all-or-nothing CSV import plus scoped CSV export at `/api/export/users`; transfers export at `/api/export/transfers`.
- **Checks:** `npm run lint`, `npm run typecheck`, `npm run test:rbac`, `npm run build`. See `PRODUCTION_READINESS.md` and `docs/OPERATIONS.md` for the deployment runbook.

