import { Role } from "@prisma/client";
import Link from "next/link";
import {
  approveRegion,
  broadcastAnnouncement,
  setAreaSuspension,
  setGlobalSubscription,
  setStudentSubscription,
} from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { BrandLogo } from "@/components/BrandLogo";
import { AutoRefresh } from "@/components/control/AutoRefresh";
import type { ChartRow } from "@/components/PerformanceChart";
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Field,
  PageHeader,
  Table,
  inputClass,
  labelClass,
  tdClass,
  thClass,
} from "@/components/ui";
import {
  AREA_STATUS_LABEL,
  activitySummary,
  areaStatus,
  compactNumber,
  percentOf,
  type AreaStatus,
} from "@/lib/control";
import { getControlRoomData } from "@/lib/control-server";
import { requireRoles } from "@/lib/guards";
import {
  INVITE_EMOJI,
  INVITE_LABEL,
  INVITE_STATUS_LABEL,
  effectiveStatus,
  invitePath,
  type InviteRole,
} from "@/lib/invite";
import { GLOBAL_MODE_LABEL, SUBSCRIPTION_SOURCE_LABEL } from "@/lib/billing/control";
import { ROLE_LABEL } from "@/lib/roles";
import { requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

const BAR_COLORS = [
  "bg-grape",
  "bg-mint",
  "bg-sunshine",
  "bg-bubblegum",
  "bg-sky",
  "bg-tangerine",
];

function StatusPill({ status }: { status: AreaStatus }) {
  const styles: Record<AreaStatus, string> = {
    ACTIVE: "bg-mint text-white",
    PENDING: "bg-sunshine text-ink",
    SUSPENDED: "bg-bubblegum text-white",
  };
  const emoji: Record<AreaStatus, string> = {
    ACTIVE: "â—",
    PENDING: "â³",
    SUSPENDED: "â›”",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black ${styles[status]}`}>
      <span aria-hidden>{emoji[status]}</span>
      {AREA_STATUS_LABEL[status]}
    </span>
  );
}

/** A bright, no-library bar chart with an accessible value on every row. */
function BarChart({
  title,
  emoji,
  rows,
  tint,
  detail,
}: {
  title: string;
  emoji: string;
  rows: ChartRow[];
  tint: "sky" | "grape" | "mint" | "sunshine";
  detail?: boolean;
}) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <Card tint={tint}>
      <h2 className="text-xl font-black text-ink">
        <span aria-hidden className="mr-2">{emoji}</span>
        {title}
      </h2>
      {rows.length === 0 ? (
        <div className="mt-4">
          <EmptyState emoji="ðŸ“‰" message="Nothing to chart yet." />
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {rows.map((row, index) => (
            <li key={`${row.label}-${index}`}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-sm font-extrabold text-ink">{row.label}</span>
                <span className="shrink-0 text-sm font-black text-ink/70">
                  {compactNumber(row.value)}
                </span>
              </div>
              <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-ink/10">
                <div
                  className={`h-full rounded-full ${BAR_COLORS[index % BAR_COLORS.length]} transition-all`}
                  style={{ width: `${percentOf(row.value, max)}%` }}
                />
              </div>
              {detail && row.detail && (
                <p className="mt-1 text-xs font-semibold text-ink/50">{row.detail}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Suspend / restore switch shared by regions, districts and schools. */
function AreaSwitch({
  level,
  id,
  status,
}: {
  level: "REGION" | "DISTRICT" | "SCHOOL";
  id: string;
  status: AreaStatus;
}) {
  if (status === "PENDING") {
    return (
      <span className="text-xs font-bold text-ink/50">Approve it in the waiting room above.</span>
    );
  }

  return (
    <form action={setAreaSuspension} className="flex flex-wrap items-center justify-end gap-2">
      <input type="hidden" name="level" value={level} />
      <input type="hidden" name="id" value={id} />
      {status === "SUSPENDED" ? (
        <Button type="submit" name="action" value="restore" tone="mint" className="min-h-9 px-3 py-1 text-xs">
          âœ… Restore
        </Button>
      ) : (
        <>
          <input
            name="reason"
            maxLength={240}
            placeholder="Reason (optional)"
            aria-label="Suspension reason"
            className="min-h-9 w-36 rounded-xl border-2 border-ink/15 bg-white px-3 py-1 text-xs font-semibold text-ink outline-none focus:border-bubblegum"
          />
          <Button type="submit" name="action" value="suspend" tone="bubblegum" className="min-h-9 px-3 py-1 text-xs">
            â¸ Suspend
          </Button>
        </>
      )}
    </form>
  );
}

function MiniStat({
  emoji,
  label,
  value,
  tone,
}: {
  emoji: string;
  label: string;
  value: number | string;
  tone: string;
}) {
  return (
    <div className={`rounded-3xl border-2 border-white/15 bg-white/10 p-3 backdrop-blur ${tone}`}>
      <p className="text-2xl leading-none" aria-hidden>{emoji}</p>
      <p className="mt-2 text-2xl font-black text-white sm:text-3xl">{value}</p>
      <p className="mt-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white/65">{label}</p>
    </div>
  );
}

export default async function ControlRoomPage({
  searchParams,
}: {
  searchParams: Promise<{ studentQuery?: string; overriddenOnly?: string; areaQuery?: string }>;
}) {
  const scope = await requireScope();
  requireRoles(scope, [Role.SUPER_ADMIN]);
  const params = await searchParams;
  const studentQuery = params.studentQuery?.trim().slice(0, 80) ?? "";
  const overriddenOnly = params.overriddenOnly === "1";
  const areaQuery = params.areaQuery?.trim().slice(0, 80) ?? "";
  const data = await getControlRoomData({ studentQuery, overriddenOnly, areaQuery });

  const activityRows: ChartRow[] = data.topRegions
    .filter((row) => row.activity > 0)
    .map((row) => ({
      label: `${row.rank}. ${row.name}`,
      value: row.activity,
      detail: activitySummary(row),
    }));

  const scaleRows: ChartRow[] = [
    { label: "ðŸŒ Regions", value: data.totals.regions },
    { label: "ðŸ™ï¸ Districts", value: data.totals.districts },
    { label: "ðŸ”— Circuits", value: data.totals.circuits },
    { label: "ðŸ« Schools", value: data.totals.schools },
    { label: "ðŸ§‘â€ðŸ« Teachers", value: data.totals.teachers },
    { label: "ðŸ§’ Students", value: data.totals.students },
    { label: "ðŸ§‘â€ðŸ¼ Parents", value: data.totals.parents },
  ];

  const top = data.mostActiveRegion;
  const best = data.bestSchool;

  return (
    <>
      <PageHeader
        emoji="â˜¢ï¸"
        title="Nuclear Control Room"
        subtitle="The national live view for the Developer / Super Admin."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <AutoRefresh seconds={120} />
            <AreaBadge compact />
          </div>
        }
      />

      {/* The reactor core: dark, glowing and deliberately different from the
          friendly school pages, so the national console feels special. */}
      <section className="relative overflow-hidden rounded-blob border-[3px] border-emerald-400/20 bg-[#101a2b] p-5 shadow-soft sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-grape/25 blur-3xl" />
        <div className="relative">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-white p-2 shadow-pop">
                <BrandLogo variant="print" className="h-12 w-auto" />
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-[0.2em] text-emerald-300/80">
                  GES National Grid
                </p>
                <h2 className="mt-1 text-2xl font-black text-white sm:text-3xl">
                  Jokpe EduTrk reactor is online
                </h2>
                <p className="mt-1 text-xs font-semibold text-emerald-100/70">
                  Analytics snapshot: {data.analyticsStale ? "stale fallback" : "fresh"}
                  {data.analyticsComputedAt ? ` ? ${new Date(data.analyticsComputedAt).toLocaleString("en-GB")}` : ""}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-emerald-400/40 bg-emerald-400/15 px-4 py-2 text-sm font-black text-emerald-200">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-300" />
              </span>
              {data.totals.activeToday} active today
            </span>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <MiniStat emoji="ðŸŒ" label="Regions" value={data.totals.regions} tone="ring-emerald-400/20" />
            <MiniStat emoji="ðŸ™ï¸" label="Districts" value={data.totals.districts} tone="ring-sky-400/20" />
            <MiniStat emoji="ðŸ”—" label="Circuits" value={data.totals.circuits} tone="ring-sunshine/20" />
            <MiniStat emoji="ðŸ«" label="Schools" value={data.totals.schools} tone="ring-mint/20" />
            <MiniStat emoji="ðŸ§‘â€ðŸ«" label="Teachers" value={data.totals.teachers} tone="ring-bubblegum/20" />
            <MiniStat emoji="ðŸ§’" label="Students" value={data.totals.students} tone="ring-grape/30" />
          </div>

          <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold text-white/60">
            <span className="rounded-full bg-white/10 px-3 py-1.5">
              ðŸ‘¥ {compactNumber(data.totals.users)} people on the platform
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1.5">
              âœ‰ï¸ {data.totals.pendingInvites} invites waiting
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1.5">
              â›” {data.totals.suspendedAreas} areas paused
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1.5">
              ðŸ“¢ {data.totals.announcements} announcements
            </span>
            <Link href="#invites" className="rounded-full bg-emerald-400/20 px-3 py-1.5 text-emerald-200 hover:bg-emerald-400/30">
              ðŸ”— View all invite links â†’
            </Link>
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Card tint="sunshine" className="relative overflow-hidden">
          <p className="text-xs font-black uppercase tracking-wide text-ink/50">ðŸ† Most active region</p>
          {top ? (
            <>
              <p className="mt-2 text-2xl font-black text-ink">ðŸŒ {top.name}</p>
              <p className="mt-1 text-sm font-bold text-ink/60">{activitySummary(top)}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-grape px-4 py-1.5 text-sm font-black text-white">
                  âš¡ {compactNumber(top.activity)} activity points
                </span>
                <span className="rounded-full bg-white/70 px-4 py-1.5 text-sm font-black text-ink">
                  ðŸ‘¥ {compactNumber(top.userCount)} people
                </span>
              </div>
            </>
          ) : (
            <p className="mt-3 text-sm font-bold text-ink/60">
              No activity in the last 30 days yet. The race is wide open!
            </p>
          )}
        </Card>

        <Card tint="mint" className="relative overflow-hidden">
          <p className="text-xs font-black uppercase tracking-wide text-ink/50">ðŸŒŸ Highest-performing school</p>
          {best ? (
            <>
              <p className="mt-2 text-2xl font-black text-ink">ðŸ« {best.name}</p>
              <p className="mt-1 text-sm font-bold text-ink/60">
                {best.regionName} Â· {compactNumber(best.marks)} marks recorded
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-mint px-4 py-1.5 text-sm font-black text-white">
                  ðŸ“Š {best.average.toFixed(1)}% average
                </span>
                <span className="rounded-full bg-white/70 px-4 py-1.5 text-sm font-black text-ink">
                  Top of the class
                </span>
              </div>
            </>
          ) : (
            <p className="mt-3 text-sm font-bold text-ink/60">
              Schools need at least 3 recorded marks before they can win the crown.
            </p>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <BarChart
          emoji="âš¡"
          title="Where the action is"
          tint="sky"
          rows={activityRows}
          detail
        />
        <BarChart
          emoji="ðŸŒ³"
          title="The GES family tree"
          tint="grape"
          rows={scaleRows}
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card tint="bubblegum">
          <h2 className="text-xl font-black text-ink">ðŸ“¢ Announce to everyone</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            National broadcast â€” every region, district, circuit, school and home will see it.
          </p>
          <form action={broadcastAnnouncement} className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Title" htmlFor="broadcast-title" className="sm:col-span-1">
              <input
                id="broadcast-title"
                name="title"
                required
                minLength={3}
                maxLength={120}
                placeholder="e.g. National reading week begins!"
                className={inputClass}
              />
            </Field>
            <Field label="Emoji" htmlFor="broadcast-emoji">
              <input
                id="broadcast-emoji"
                name="emoji"
                defaultValue="ðŸ“¢"
                maxLength={8}
                className={inputClass}
              />
            </Field>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="broadcast-body">Message</label>
              <textarea
                id="broadcast-body"
                name="body"
                required
                minLength={5}
                rows={4}
                className={inputClass}
                placeholder="Write the message every user will readâ€¦"
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" tone="grape" className="w-full text-lg">
                ðŸš€ Send to all users
              </Button>
            </div>
          </form>
        </Card>

        <Card tint="sunshine">
          <h2 className="text-xl font-black text-ink">â³ Waiting room</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            New regions stay switched off until you approve them.
          </p>
          {data.pendingRegions.length === 0 ? (
            <div className="mt-4">
              <Alert kind="success">
                âœ… No regions are waiting. Every region is approved and switched on.
              </Alert>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.pendingRegions.map((region) => (
                <li
                  key={region.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-ink/10 bg-white/80 p-4"
                >
                  <div>
                    <p className="font-black text-ink">ðŸŒ {region.name}</p>
                    <p className="text-xs font-bold text-ink/50">
                      {region.code} Â· {region._count.districts} districts Â· {region._count.users} people
                    </p>
                  </div>
                  <form action={approveRegion}>
                    <input type="hidden" name="id" value={region.id} />
                    <Button type="submit" tone="mint" className="min-h-9 px-4 py-1.5 text-sm">
                      âœ… Approve
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5 rounded-2xl bg-white/70 p-4">
            <p className="text-sm font-black text-ink">Need a new region?</p>
            <p className="mt-1 text-xs font-semibold text-ink/60">
              Create it in Regions and tick <span className="font-black">queue for approval</span>.
            </p>
            <Link href="/manage/regions" className="mt-3 inline-block text-sm font-black text-grape hover:underline">
              Open Regions â†’
            </Link>
          </div>
        </Card>
      </div>

      <section id="subscriptions" className="mt-8 scroll-mt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black text-ink">ðŸ“± Subscription switches</h2>
            <p className="mt-1 text-sm font-semibold text-ink/60">
              Turn the Student Pass ON or OFF for every student, or for one learner. Changes take effect
              on the next page load â€” no re-login needed.
            </p>
          </div>
          <span className="rounded-full bg-grape px-4 py-1.5 text-xs font-black text-white">
            ðŸŒ {GLOBAL_MODE_LABEL[data.subscriptionControl.mode]}
          </span>
        </div>

        <Card tint="grape" className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-black text-ink">All students</h3>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-grape">
              {GLOBAL_MODE_LABEL[data.subscriptionControl.mode]}
            </span>
          </div>
          <p className="mt-1 text-xs font-semibold text-ink/60">
            ON grants every student access without payment. OFF blocks access even for paid passes.
            Normal restores paid 30-day passes. Individual overrides below always win.
          </p>
          {data.subscriptionControl.reason && (
            <p className="mt-2 text-xs font-semibold text-ink/70">
              Latest reason: â€œ{data.subscriptionControl.reason}â€
            </p>
          )}
          <form action={setGlobalSubscription} className="mt-4 flex flex-wrap items-center gap-2">
            <input
              name="reason"
              maxLength={240}
              placeholder="Reason (optional)"
              aria-label="Global subscription reason"
              className="min-h-10 w-full rounded-xl border-2 border-ink/15 bg-white px-3 py-1.5 text-xs font-semibold text-ink outline-none focus:border-grape sm:w-56"
            />
            {data.subscriptionControl.mode !== "ALL_ON" && (
              <Button type="submit" name="mode" value="ALL_ON" tone="mint" className="min-h-9 px-3 py-1 text-xs">
                âœ… Turn ON for all
              </Button>
            )}
            {data.subscriptionControl.mode !== "ALL_OFF" && (
              <Button type="submit" name="mode" value="ALL_OFF" tone="bubblegum" className="min-h-9 px-3 py-1 text-xs">
                â›” Turn OFF for all
              </Button>
            )}
            {data.subscriptionControl.mode !== "NORMAL" && (
              <Button type="submit" name="mode" value="NORMAL" tone="sky" className="min-h-9 px-3 py-1 text-xs">
                â†© Back to paid passes
              </Button>
            )}
          </form>
        </Card>

        <Card tint="white" className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-black text-ink">ðŸ§’ Individual students</h3>
              <p className="mt-1 text-xs font-semibold text-ink/60">
                {data.subscriptionControl.overriddenCount} student override(s) Â· Core classes, results and
                attendance stay free for everyone.
              </p>
            </div>
            <form method="get" className="flex flex-wrap items-center gap-2">
              {areaQuery && <input type="hidden" name="areaQuery" value={areaQuery} />}
              <input
                name="studentQuery"
                defaultValue={studentQuery}
                maxLength={80}
                placeholder="Search name or email"
                aria-label="Search students"
                className="min-h-9 w-48 rounded-xl border-2 border-ink/15 bg-white px-3 py-1 text-xs font-semibold text-ink outline-none focus:border-grape"
              />
              <label className="flex items-center gap-1.5 text-xs font-bold text-ink/70">
                <input
                  type="checkbox"
                  name="overriddenOnly"
                  value="1"
                  defaultChecked={overriddenOnly}
                />
                Overrides only
              </label>
              <Button type="submit" tone="sky" className="min-h-9 px-3 py-1 text-xs">
                Search
              </Button>
            </form>
          </div>
          <p className="mt-2 text-xs font-bold text-ink/45">
            Precedence: student override â†’ all-students switch â†’ paid 30-day pass.
          </p>

          {data.subscriptionStudents.length === 0 ? (
            <p className="mt-4 text-sm font-semibold text-ink/55">No students match this search.</p>
          ) : (
            <div className="mt-4">
              <Table>
                <thead>
                  <tr>
                    <th className={thClass}>Student</th>
                    <th className={thClass}>Access</th>
                    <th className={thClass}>Paid pass</th>
                    <th className={thClass}><span className="sr-only">Control</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.subscriptionStudents.map((student) => (
                    <tr key={student.id}>
                      <td className={tdClass}>
                        <span className="font-black">{student.name}</span>
                        <span className="block text-xs font-semibold text-ink/50">{student.email}</span>
                        <span className="block text-xs font-semibold text-ink/40">{student.schoolName}</span>
                      </td>
                      <td className={tdClass}>
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-black ${
                            student.active ? "bg-mint text-white" : "bg-bubblegum text-white"
                          }`}
                        >
                          {student.active ? "â— ON" : "â›” OFF"}
                        </span>
                        <span className="mt-1 block text-xs font-semibold text-ink/50">
                          {SUBSCRIPTION_SOURCE_LABEL[student.source]}
                        </span>
                        {student.overrideReason && (
                          <span className="mt-0.5 block text-xs font-semibold text-bubblegum">
                            â€œ{student.overrideReason}â€
                          </span>
                        )}
                      </td>
                      <td className={tdClass}>
                        {student.paidActive && student.paidEndsAt ? (
                          <span className="text-xs font-bold text-ink/70">
                            Until {student.paidEndsAt.slice(0, 10)}
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-ink/40">â€”</span>
                        )}
                      </td>
                      <td className={tdClass}>
                        <form action={setStudentSubscription} className="flex flex-wrap items-center justify-end gap-2">
                          <input type="hidden" name="userId" value={student.id} />
                          <input
                            name="reason"
                            maxLength={240}
                            placeholder="Reason (optional)"
                            aria-label={`Reason for ${student.name}`}
                            className="min-h-9 w-36 rounded-xl border-2 border-ink/15 bg-white px-3 py-1 text-xs font-semibold text-ink outline-none focus:border-grape"
                          />
                          <Button type="submit" name="override" value="FORCE_ON" tone="mint" className="min-h-9 px-3 py-1 text-xs">
                            âœ… ON
                          </Button>
                          <Button type="submit" name="override" value="FORCE_OFF" tone="bubblegum" className="min-h-9 px-3 py-1 text-xs">
                            â›” OFF
                          </Button>
                          {student.override !== "NONE" && (
                            <Button type="submit" name="override" value="NONE" tone="sky" className="min-h-9 px-3 py-1 text-xs">
                              â†© Reset
                            </Button>
                          )}
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card>
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black text-ink">ðŸ›‘ Suspension bay</h2>
            <p className="mt-1 text-sm font-semibold text-ink/60">
              Pausing an area is always reversible. Data stays safe; people are locked out until you restore them.
            </p>
          </div>
          <form method="get" className="flex flex-wrap items-center gap-2">
            {studentQuery && <input type="hidden" name="studentQuery" value={studentQuery} />}
            {overriddenOnly && <input type="hidden" name="overriddenOnly" value="1" />}
            <input
              name="areaQuery"
              defaultValue={areaQuery}
              maxLength={80}
              placeholder="Find district or school"
              aria-label="Search districts and schools"
              className="min-h-9 w-48 rounded-xl border-2 border-ink/15 bg-white px-3 py-1 text-xs font-semibold text-ink outline-none focus:border-bubblegum"
            />
            <Button type="submit" tone="sky" className="min-h-9 px-3 py-1 text-xs">
              Search
            </Button>
          </form>
        </div>
        <p className="mt-2 text-xs font-bold text-ink/45">
          Showing every paused area and up to 60 matches. Search by name or code to suspend any other district or school.
        </p>

        <div className="mt-5 space-y-4">
          <details className="rounded-3xl border-[3px] border-ink/10 bg-white p-5" open>
            <summary className="cursor-pointer text-lg font-black text-ink">
              ðŸŒ Regions ({data.totals.suspendedRegions} paused)
            </summary>
            <div className="mt-4">
              <Table>
                <thead>
                  <tr>
                    <th className={thClass}>Region</th>
                    <th className={thClass}>Status</th>
                    <th className={thClass}>Districts / people</th>
                    <th className={thClass}><span className="sr-only">Control</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.regions.map((region) => {
                    const status = areaStatus(region.approved, region.suspendedAt);
                    return (
                      <tr key={region.id}>
                        <td className={tdClass}>
                          <span className="font-black">ðŸŒ {region.name}</span>
                          <span className="ml-2 text-xs font-bold text-ink/40">{region.code}</span>
                          {region.suspendedReason && status === "SUSPENDED" && (
                            <p className="mt-1 text-xs font-semibold text-bubblegum">â€œ{region.suspendedReason}â€</p>
                          )}
                        </td>
                        <td className={tdClass}><StatusPill status={status} /></td>
                        <td className={tdClass}>{region._count.districts} / {region._count.users}</td>
                        <td className={tdClass}>
                          <AreaSwitch level="REGION" id={region.id} status={status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          </details>

          <details className="rounded-3xl border-[3px] border-ink/10 bg-white p-5">
            <summary className="cursor-pointer text-lg font-black text-ink">
              ðŸ™ï¸ Districts ({data.totals.suspendedDistricts} paused)
            </summary>
            <div className="mt-4">
              {data.districts.length === 0 ? (
                <p className="text-sm font-semibold text-ink/55">
                  No paused or matching districts. Search by name or code above to suspend one.
                </p>
              ) : (
              <Table>
                <thead>
                  <tr>
                    <th className={thClass}>District</th>
                    <th className={thClass}>Region</th>
                    <th className={thClass}>Status</th>
                    <th className={thClass}>Circuits / schools / people</th>
                    <th className={thClass}><span className="sr-only">Control</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.districts.map((district) => {
                    const status = areaStatus(true, district.suspendedAt);
                    return (
                      <tr key={district.id}>
                        <td className={tdClass}>
                          <span className="font-black">ðŸ™ï¸ {district.name}</span>
                          {district.suspendedReason && status === "SUSPENDED" && (
                            <p className="mt-1 text-xs font-semibold text-bubblegum">â€œ{district.suspendedReason}â€</p>
                          )}
                        </td>
                        <td className={tdClass}>{district.region.name}</td>
                        <td className={tdClass}><StatusPill status={status} /></td>
                        <td className={tdClass}>
                          {district._count.circuits} / {district._count.schools} / {district._count.users}
                        </td>
                        <td className={tdClass}>
                          <AreaSwitch level="DISTRICT" id={district.id} status={status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
              )}
            </div>
          </details>

          <details className="rounded-3xl border-[3px] border-ink/10 bg-white p-5">
            <summary className="cursor-pointer text-lg font-black text-ink">
              ðŸ« Schools ({data.totals.suspendedSchools} paused)
            </summary>
            <div className="mt-4">
              {data.schools.length === 0 ? (
                <p className="text-sm font-semibold text-ink/55">
                  No paused or matching schools. Search by name or code above to suspend one.
                </p>
              ) : (
              <Table>
                <thead>
                  <tr>
                    <th className={thClass}>School</th>
                    <th className={thClass}>Circuit / district</th>
                    <th className={thClass}>Status</th>
                    <th className={thClass}>People / classes</th>
                    <th className={thClass}><span className="sr-only">Control</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.schools.map((school) => {
                    const status = areaStatus(true, school.suspendedAt);
                    return (
                      <tr key={school.id}>
                        <td className={tdClass}>
                          <span className="font-black">ðŸ« {school.name}</span>
                          <span className="ml-2 text-xs font-bold text-ink/40">{school.code}</span>
                          {school.suspendedReason && status === "SUSPENDED" && (
                            <p className="mt-1 text-xs font-semibold text-bubblegum">â€œ{school.suspendedReason}â€</p>
                          )}
                        </td>
                        <td className={tdClass}>
                          <span className="text-xs font-bold text-ink/60">
                            {school.circuit.name}
                            {school.district ? ` Â· ${school.district.name}` : ""}
                          </span>
                        </td>
                        <td className={tdClass}><StatusPill status={status} /></td>
                        <td className={tdClass}>{school._count.users} / {school._count.classes}</td>
                        <td className={tdClass}>
                          <AreaSwitch level="SCHOOL" id={school.id} status={status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
              )}
            </div>
          </details>
        </div>
      </section>

      <section id="invites" className="mt-8 scroll-mt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black text-ink">ðŸ”— Every invite link</h2>
            <p className="mt-1 text-sm font-semibold text-ink/60">
              The whole invitation chain, newest first. Share a link only with the person it is meant for.
            </p>
          </div>
          <Link href="/invites" className="text-sm font-black text-grape hover:underline">
            Open the invite chain â†’
          </Link>
        </div>

        <div className="mt-4">
          {data.invites.length === 0 ? (
            <EmptyState emoji="ðŸ”—" message="No invites have been created yet." />
          ) : (
            <Table>
              <thead>
                <tr>
                  <th className={thClass}>Role</th>
                  <th className={thClass}>Area</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>Invited by</th>
                  <th className={thClass}>Link</th>
                </tr>
              </thead>
              <tbody>
                {data.invites.map((invite) => {
                  const status = effectiveStatus(invite.status, invite.expiresAt);
                  const area =
                    [invite.region?.name, invite.district?.name, invite.circuit?.name, invite.school?.name]
                      .filter(Boolean)
                      .join(" Â· ") || "National";
                  return (
                    <tr key={invite.id}>
                      <td className={tdClass}>
                        <span className="font-black">
                          {INVITE_EMOJI[invite.role as InviteRole] ?? "ðŸ”—"}{" "}
                          {INVITE_LABEL[invite.role as InviteRole] ?? invite.role}
                        </span>
                      </td>
                      <td className={tdClass}>{area}</td>
                      <td className={tdClass}>
                        <span className="rounded-full bg-cream px-3 py-1 text-xs font-black text-ink/70">
                          {INVITE_STATUS_LABEL[status] ?? status}
                        </span>
                      </td>
                      <td className={tdClass}>
                        <span className="text-xs font-bold text-ink/60">
                          {invite.inviter.emoji} {invite.inviter.name}
                        </span>
                      </td>
                      <td className={tdClass}>
                        <code className="block max-w-[22rem] break-all rounded-xl bg-cream px-3 py-2 text-xs font-bold text-grape">
                          {invitePath(invite.role, invite.token)}
                        </code>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </div>
      </section>

      <section className="mt-8">
        <Card tint="white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-black text-ink">ðŸ§¾ Recent command log</h2>
            <Link href="/audit" className="text-sm font-black text-grape hover:underline">
              Open the full audit log â†’
            </Link>
          </div>
          {data.recentLogs.length === 0 ? (
            <p className="mt-3 text-sm font-semibold text-ink/60">No privileged changes yet.</p>
          ) : (
            <ul className="mt-4 divide-y-2 divide-ink/5">
              {data.recentLogs.map((log) => (
                <li key={log.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-black text-ink">
                      {log.actorName} <span className="text-grape">Â· {log.action}</span>
                    </p>
                    <p className="mt-0.5 truncate text-xs font-semibold text-ink/55">{log.summary}</p>
                  </div>
                  <time className="text-xs font-bold text-ink/40" dateTime={log.createdAt.toISOString()}>
                    {new Date(log.createdAt).toLocaleString("en-GB")}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <p className="mt-6 text-xs font-bold text-ink/40">
        Signed in as {ROLE_LABEL[scope.role]} ? Auto-refreshes every 2 minutes (paused while typing/submitting). Suspensions take effect on the next page load or login.
        Analytics use a cached snapshot to keep controls fast at national scale{data.analyticsComputedAt ? ` (updated ${new Date(data.analyticsComputedAt).toLocaleString("en-GB")}${data.analyticsStale ? ", stale fallback" : ""})` : ""}.
      </p>
    </>
  );
}

