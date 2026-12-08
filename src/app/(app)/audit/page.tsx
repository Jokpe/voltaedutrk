import { Role } from "@prisma/client";
import { AreaBadge } from "@/components/AreaBadge";
import { Card, EmptyState, PageHeader, Table, tdClass, thClass } from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { ADMIN_ROLES } from "@/lib/roles";
import { requireScope, userWhere } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const scope = await requireScope();
  requireRoles(scope, ADMIN_ROLES);

  const logs = await prisma.auditLog.findMany({
    where: scope.role === Role.SUPER_ADMIN ? {} : { actor: { is: userWhere(scope) } },
    include: { actor: { select: { name: true, emoji: true } } },
    orderBy: { createdAt: "desc" },
    take: 80,
  });

  return (
    <>
      <PageHeader emoji="🛡️" title="Audit log" subtitle="Every privileged change leaves a trace." action={<AreaBadge compact />} />
      <Card tint="white" className="p-0 sm:p-0">
        {logs.length === 0 ? (
          <div className="p-6"><EmptyState emoji="🛡️" message="No changes recorded yet." /></div>
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={thClass}>When</th>
                <th className={thClass}>Who</th>
                <th className={thClass}>Action</th>
                <th className={thClass}>What happened</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className={tdClass}>{new Date(log.createdAt).toLocaleString("en-GB")}</td>
                  <td className={tdClass}>{log.actor?.emoji ?? "🤖"} {log.actorName}</td>
                  <td className={tdClass}>
                    <span className="rounded-full bg-grape/10 px-3 py-1 text-xs font-black text-grape">{log.action}</span>
                  </td>
                  <td className={tdClass}>{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
