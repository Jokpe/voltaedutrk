import { ApprovalStatus, RegistrationSource, Role } from "@prisma/client";
import { AreaBadge } from "@/components/AreaBadge";
import { Alert, Button, Card, EmptyState, PageHeader, Table, tdClass, thClass } from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { ADMIN_ROLES } from "@/lib/roles";
import { requireScope, userWhere } from "@/lib/scope";
import { classLabel } from "@/lib/school";
import { approveSelfRegistration, rejectSelfRegistration } from "@/app/approval-actions";

export const dynamic = "force-dynamic";

export default async function ApprovalsPage() {
  const scope = await requireScope();
  requireRoles(scope, ADMIN_ROLES);

  const pending = await prisma.user.findMany({
    where: {
      ...userWhere(scope),
      role: Role.STUDENT,
      registrationSource: RegistrationSource.SELF,
      approvalStatus: ApprovalStatus.PENDING,
    },
    include: {
      region: { select: { name: true } },
      district: { select: { name: true } },
      circuit: { select: { name: true } },
      school: { select: { name: true } },
      class: { select: { name: true, level: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <>
      <PageHeader
        emoji="✅"
        title="Student account approvals"
        subtitle="Review self-registered student accounts. Approve to activate, or reject to block access."
        action={<AreaBadge compact />}
      />

      <Card tint="sunshine">
        <p className="text-sm font-semibold text-ink/70">
          Students who register themselves choose their region, district, circuit, school and class. Their details are recorded here for you to review before they can sign in.
        </p>
      </Card>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black text-ink">Pending approvals ({pending.length})</h2>
        {pending.length === 0 ? (
          <EmptyState emoji="✅" message="No pending student registrations in your area." />
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={thClass}>Student</th>
                <th className={thClass}>Selected school / class</th>
                <th className={thClass}>Area</th>
                <th className={thClass}>Registered</th>
                <th className={thClass}>Action</th>
              </tr>
            </thead>
            <tbody>
              {pending.map((user) => (
                <tr key={user.id}>
                  <td className={tdClass}>
                    <div>
                      <p className="font-black">{user.emoji} {user.name}</p>
                      <p className="text-xs font-bold text-ink/50">{user.email}</p>
                      {user.phone && <p className="text-xs font-bold text-ink/50">{user.phone}</p>}
                    </div>
                  </td>
                  <td className={tdClass}>
                    <p className="font-bold">{user.school?.name ?? "?"}</p>
                    <p className="text-xs font-bold text-ink/50">{user.class ? classLabel(user.class.name, user.class.level) : "No class"}</p>
                  </td>
                  <td className={tdClass}>
                    <span className="text-xs font-bold text-ink/60">
                      {[user.region?.name, user.district?.name, user.circuit?.name].filter(Boolean).join(" › ") || "—"}
                    </span>
                  </td>
                  <td className={tdClass}>
                    <span className="text-xs font-bold text-ink/60">{user.createdAt.toLocaleString()}</span>
                  </td>
                  <td className={tdClass}>
                    <div className="flex gap-2">
                      <form action={approveSelfRegistration}>
                        <input type="hidden" name="userId" value={user.id} />
                        <Button type="submit" tone="mint">Approve</Button>
                      </form>
                      <form action={rejectSelfRegistration}>
                        <input type="hidden" name="userId" value={user.id} />
                        <Button type="submit" tone="white">Reject</Button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="mt-3">
          <Alert kind="info">Only self-registered student accounts appear here. Admin-created and invite-created accounts are handled in People.</Alert>
        </div>
      </section>
    </>
  );
}
