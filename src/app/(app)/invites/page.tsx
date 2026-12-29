import { Prisma, Role } from "@prisma/client";
import { deactivateInvite } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { InviteGenerator } from "@/components/InviteGenerator";
import {
  Alert, Button, Card, EmptyState, PageHeader, StatCard, Table, tdClass, thClass,
} from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import {
  INVITE_DAYS, INVITE_EMOJI, INVITE_LABEL, INVITE_STATUS_LABEL, NEXT_INVITE_ROLE,
  daysLeft, effectiveStatus, invitePath,
} from "@/lib/invite";
import { prisma } from "@/lib/prisma";
import { TEACHING_ROLES } from "@/lib/roles";
import {
  circuitWhere, classWhere, districtWhere, regionWhere, requireScope, schoolWhere, userWhere,
} from "@/lib/scope";

export const dynamic = "force-dynamic";

const inviteInclude = {
  inviter: { select: { id: true, name: true, emoji: true } },
  invitee: { select: { id: true, name: true, emoji: true } },
  region: { select: { name: true } },
  district: { select: { name: true } },
  circuit: { select: { name: true } },
  school: { select: { name: true } },
} as const;

type VisibleInvite = Prisma.InviteGetPayload<{ include: typeof inviteInclude }>;

function areaOf(invite: VisibleInvite): string {
  return (
    [invite.region?.name, invite.district?.name, invite.circuit?.name, invite.school?.name]
      .filter(Boolean)
      .join(" › ") || "National"
  );
}

function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PENDING: "bg-sunshine text-ink",
    ACCEPTED: "bg-mint text-white",
    DEACTIVATED: "bg-bubblegum text-white",
    EXPIRED: "bg-ink/10 text-ink",
  };
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-black ${styles[status] ?? "bg-white"}`}>
      {INVITE_STATUS_LABEL[status] ?? status}
    </span>
  );
}

function TreeNode({
  invite,
  childrenByParent,
}: {
  invite: VisibleInvite;
  childrenByParent: Map<string, VisibleInvite[]>;
}) {
  const status = effectiveStatus(invite.status, invite.expiresAt);
  const kids = childrenByParent.get(invite.id) ?? [];

  return (
    <li className="relative pl-7">
      <span className="absolute left-2 top-5 h-full w-0.5 bg-ink/15" aria-hidden />
      <div className="rounded-3xl border-[3px] border-ink/10 bg-white p-4 shadow-soft">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-2xl">{INVITE_EMOJI[invite.role as keyof typeof INVITE_EMOJI] ?? "🔗"}</span>
          <span className="font-black text-ink">{INVITE_LABEL[invite.role as keyof typeof INVITE_LABEL] ?? invite.role}</span>
          <StatusPill status={status} />
        </div>
        <p className="mt-2 text-sm font-bold text-ink/60">
          📍 {areaOf(invite)} · 🔑 <span className="font-black text-grape">{invite.token}</span>
        </p>
        <p className="mt-1 text-xs font-bold text-ink/50">
          {invite.inviter.emoji} {invite.inviter.name} →{" "}
          {invite.invitee ? `${invite.invitee.emoji} ${invite.invitee.name}` : "⏳ waiting for registration"}
        </p>
      </div>
      {kids.length > 0 && (
        <ul className="mt-3 space-y-3">
          {kids.map((child) => (
            <TreeNode key={child.id} invite={child} childrenByParent={childrenByParent} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default async function InvitesPage() {
  const scope = await requireScope();
  requireRoles(scope, TEACHING_ROLES);

  const nextRole = NEXT_INVITE_ROLE[scope.role];

  const [myInvite, invites, regions, districts, circuits, schools, classes] = await Promise.all([
    prisma.invite.findFirst({
      where: { inviteeId: scope.id },
      include: inviteInclude,
    }),
    prisma.invite.findMany({
      where: { inviter: { is: userWhere(scope) } },
      include: inviteInclude,
      orderBy: { createdAt: "desc" },
    }),
    nextRole === "REGION_ADMIN" ? prisma.region.findMany({ where: regionWhere(scope), orderBy: { name: "asc" } }) : Promise.resolve([]),
    nextRole === "DISTRICT_ADMIN" ? prisma.district.findMany({ where: districtWhere(scope), orderBy: { name: "asc" } }) : Promise.resolve([]),
    nextRole === "CIRCUIT_ADMIN" ? prisma.circuit.findMany({ where: circuitWhere(scope), orderBy: { name: "asc" } }) : Promise.resolve([]),
    nextRole === "SCHOOL_ADMIN" ? prisma.school.findMany({ where: schoolWhere(scope), orderBy: { name: "asc" } }) : Promise.resolve([]),
    prisma.schoolClass.findMany({ where: classWhere(scope), orderBy: { name: "asc" } }),
  ]);

  const statuses = invites.map((invite) => effectiveStatus(invite.status, invite.expiresAt));
  const counts = {
    PENDING: statuses.filter((status) => status === "PENDING").length,
    ACCEPTED: statuses.filter((status) => status === "ACCEPTED").length,
    DEACTIVATED: statuses.filter((status) => status === "DEACTIVATED").length,
    EXPIRED: statuses.filter((status) => status === "EXPIRED").length,
  };

  // A child invite is one whose inviter joined through another visible invite.
  const byInvitee = new Map(
    invites.filter((invite) => invite.inviteeId).map((invite) => [invite.inviteeId!, invite])
  );
  const children = new Map<string, VisibleInvite[]>();
  const roots: VisibleInvite[] = [];
  for (const invite of invites) {
    const parent = byInvitee.get(invite.inviterId);
    if (parent && parent.id !== invite.id) {
      children.set(parent.id, [...(children.get(parent.id) ?? []), invite]);
    } else {
      roots.push(invite);
    }
  }

  const options =
    nextRole === "REGION_ADMIN" ? regions.map((r) => ({ id: r.id, label: r.name })) :
    nextRole === "DISTRICT_ADMIN" ? districts.map((d) => ({ id: d.id, label: d.name })) :
    nextRole === "CIRCUIT_ADMIN" ? circuits.map((c) => ({ id: c.id, label: c.name })) :
    nextRole === "SCHOOL_ADMIN" ? schools.map((s) => ({ id: s.id, label: s.name })) : [];

  return (
    <>
      <PageHeader
        emoji="🔗"
        title="Invite chain"
        subtitle="One link grows the family tree — each admin invites the next level down."
        action={<AreaBadge compact />}
      />

      {myInvite && (
        <Card tint="sky" className="mb-6">
          <p className="text-sm font-extrabold text-ink/60">🌱 How you joined</p>
          <p className="mt-2 font-black text-ink">
            {myInvite.inviter.emoji} {myInvite.inviter.name} invited you as{" "}
            {INVITE_LABEL[myInvite.role as keyof typeof INVITE_LABEL] ?? myInvite.role} · 📍 {areaOf(myInvite)}
          </p>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard emoji="⏳" label="Pending" value={counts.PENDING} index={0} />
        <StatCard emoji="✅" label="Accepted" value={counts.ACCEPTED} index={1} />
        <StatCard emoji="⌛" label="Expired" value={counts.EXPIRED} index={2} />
        <StatCard emoji="⛔" label="Deactivated" value={counts.DEACTIVATED} index={3} />
      </div>

      {nextRole ? (
        <Card tint="sunshine" className="mt-8">
          <h2 className="text-xl font-black text-ink">
            ➕ Invite {INVITE_EMOJI[nextRole]} {INVITE_LABEL[nextRole]}
          </h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            The link expires in {INVITE_DAYS} days. The new admin inherits this area automatically.
          </p>
          <div className="mt-5">
            <InviteGenerator
              role={nextRole}
              roleLabel={INVITE_LABEL[nextRole]}
              emoji={INVITE_EMOJI[nextRole]}
              options={options}
              classes={classes.map((item) => ({ id: item.id, label: item.name }))}
            />
          </div>
        </Card>
      ) : (
        <div className="mt-8"><Alert kind="info">🎉 This is the end of the invite chain — learners and parents join through their school.</Alert></div>
      )}

      <section className="mt-9">
        <h2 className="mb-4 text-xl font-black text-ink sm:text-2xl">🌳 Who invited who</h2>
        {roots.length === 0 ? (
          <EmptyState emoji="🌱" message="No invites in your chain yet. Generate the first link above!" />
        ) : (
          <Card tint="mint">
            <ul className="space-y-4">
              {roots.map((invite) => (
                <TreeNode key={invite.id} invite={invite} childrenByParent={children} />
              ))}
            </ul>
          </Card>
        )}
      </section>

      <section className="mt-9">
        <h2 className="mb-4 text-xl font-black text-ink sm:text-2xl">📋 All links ({invites.length})</h2>
        {invites.length === 0 ? (
          <EmptyState emoji="🔗" message="No invite links created in your area yet." />
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={thClass}>Role</th>
                <th className={thClass}>Area</th>
                <th className={thClass}>Inviter → Invitee</th>
                <th className={thClass}>Status</th>
                <th className={thClass}>Expires</th>
                <th className={thClass}>Link / Action</th>
              </tr>
            </thead>
            <tbody>
              {invites.map((invite) => {
                const status = effectiveStatus(invite.status, invite.expiresAt);
                const canDeactivate =
                  status === "PENDING" &&
                  (invite.inviterId === scope.id || scope.role === Role.SUPER_ADMIN);
                return (
                  <tr key={invite.id}>
                    <td className={tdClass}>
                      <span className="mr-1 text-lg">{INVITE_EMOJI[invite.role as keyof typeof INVITE_EMOJI]}</span>
                      <span className="font-black">{INVITE_LABEL[invite.role as keyof typeof INVITE_LABEL] ?? invite.role}</span>
                    </td>
                    <td className={tdClass}><span className="text-xs font-bold text-ink/60">{areaOf(invite)}</span></td>
                    <td className={tdClass}>
                      <span className="text-xs font-bold text-ink/70">
                        {invite.inviter.emoji} {invite.inviter.name} →{" "}
                        {invite.invitee ? `${invite.invitee.emoji} ${invite.invitee.name}` : "⏳ pending"}
                      </span>
                    </td>
                    <td className={tdClass}><StatusPill status={status} /></td>
                    <td className={tdClass}>
                      <span className="text-xs font-bold text-ink/60">
                        {status === "PENDING" ? `${daysLeft(invite.expiresAt)} days left` : new Date(invite.expiresAt).toLocaleDateString("en-GB")}
                      </span>
                    </td>
                    <td className={tdClass}>
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={invitePath(invite.role, invite.token)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-xl bg-sky/25 px-3 py-1.5 text-xs font-black text-grape underline decoration-2"
                        >
                          {invite.token} ↗
                        </a>
                        {canDeactivate && (
                          <form action={deactivateInvite}>
                            <input type="hidden" name="id" value={invite.id} />
                            <Button type="submit" tone="white" title="Deactivate this link">⛔</Button>
                          </form>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
        <p className="mt-4">
          <Alert kind="info">🔒 You only see links created by people inside your own area.</Alert>
        </p>
      </section>
    </>
  );
}
