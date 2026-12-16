import { Prisma, Role, TransferStatus } from "@prisma/client";
import { AreaBadge } from "@/components/AreaBadge";
import {
  Alert, Card, EmptyState, LinkButton, PageHeader, Table, tdClass, thClass,
} from "@/components/ui";
import { Pagination, SearchForm } from "@/components/Pagination";
import { requireRoles } from "@/lib/guards";
import { pageNumber, pageRange, searchTerm, type PageParams } from "@/lib/pagination";
import { prisma } from "@/lib/prisma";
import { requireScope } from "@/lib/scope";
import { applyDueTransfers } from "@/lib/transfer-runner";
import { transferVisibleWhere } from "@/lib/transfer-visibility";
import {
  canDecide, decidedApproverIds, isScheduledTransfer, planFromApprovals, stageForActor,
  transferStatusLabel, type TransferActor,
} from "@/lib/transfers";

export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<TransferStatus, string> = {
  PENDING: "bg-sunshine/30 text-ink",
  COMPLETED: "bg-mint/20 text-mint",
  REJECTED: "bg-bubblegum/20 text-bubblegum",
  CANCELLED: "bg-ink/10 text-ink/60",
  EXPIRED: "bg-ink/10 text-ink/60",
};

export default async function TransfersPage({ searchParams }: { searchParams: Promise<PageParams> }) {
  const scope = await requireScope();
  requireRoles(scope, [
    Role.SUPER_ADMIN, Role.REGION_ADMIN, Role.DISTRICT_ADMIN, Role.CIRCUIT_ADMIN, Role.SCHOOL_ADMIN,
  ]);
  await applyDueTransfers();

  const params = await searchParams;
  const q = searchTerm(params.q);
  const baseWhere = transferVisibleWhere(scope);
  const where: Prisma.TransferRequestWhereInput = {
    AND: [
      baseWhere,
      ...(q ? [{ OR: [
        { studentName: { contains: q, mode: "insensitive" as const } },
        { fromSchoolName: { contains: q, mode: "insensitive" as const } },
        { toSchoolName: { contains: q, mode: "insensitive" as const } },
        { fromAdmissionNumber: { contains: q, mode: "insensitive" as const } },
      ] }] : []),
    ],
  };
  const page = pageRange(pageNumber(params.page), await prisma.transferRequest.count({ where }));

  const transfers = await prisma.transferRequest.findMany({
    where,
    include: { approvals: { orderBy: { stage: "asc" } } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    skip: page.skip,
    take: page.take,
  });

  const actor: TransferActor = {
    id: scope.id,
    name: scope.name,
    role: scope.role,
    regionId: scope.regionId,
    districtId: scope.districtId,
    circuitId: scope.circuitId,
    schoolId: scope.schoolId,
  };

  const rows = transfers.map((transfer) => {
    const plan = planFromApprovals(transfer.approvals);
    const myStage = stageForActor(plan, actor);
    const yourTurn =
      transfer.status === TransferStatus.PENDING &&
      canDecide(plan, transfer.currentStage, decidedApproverIds(transfer.approvals), actor);
    const current = plan[transfer.currentStage];
    return { transfer, current, myStage, yourTurn, scheduled: isScheduledTransfer(transfer) };
  });

  const waiting = rows.filter((row) => row.yourTurn);
  const scheduledRows = rows.filter((row) => row.scheduled);
  const open = rows.filter(
    (row) => row.transfer.status === TransferStatus.PENDING && !row.yourTurn && !row.scheduled
  );
  const closed = rows.filter((row) => row.transfer.status !== TransferStatus.PENDING);

  function TransferTable({ items }: { items: typeof rows }) {
    return (
      <Table>
        <thead>
          <tr>
            <th className={thClass}>Learner</th>
            <th className={thClass}>Move</th>
            <th className={thClass}>Effective</th>
            <th className={thClass}>Waiting on</th>
            <th className={thClass}>Status</th>
            <th className={thClass} />
          </tr>
        </thead>
        <tbody>
          {items.map(({ transfer, current, yourTurn, scheduled }) => (
            <tr key={transfer.id} className={yourTurn ? "bg-sunshine/20" : undefined}>
              <td className={tdClass}>
                <span className="font-black">{transfer.studentName}</span>
                <span className="block text-xs font-bold text-ink/50">{transfer.fromAdmissionNumber}</span>
              </td>
              <td className={tdClass}>
                <span className="font-bold">{transfer.fromSchoolName}</span>
                <span className="mx-1 text-ink/40">→</span>
                <span className="font-bold">{transfer.toSchoolName}</span>
                <span className="block text-xs font-bold text-ink/50">
                  {transfer.fromClassName} → {transfer.toClassName}
                </span>
              </td>
              <td className={tdClass}>{transfer.effectiveDate.toISOString().slice(0, 10)}</td>
              <td className={tdClass}>
                {transfer.status !== TransferStatus.PENDING
                  ? transferStatusLabel(transfer)
                  : scheduled
                    ? `Term start · ${transfer.effectiveDate.toISOString().slice(0, 10)}`
                    : current?.title ?? "—"}
                {yourTurn && <span className="ml-2 rounded-full bg-grape px-2 py-0.5 text-[10px] font-black text-white">YOUR TURN</span>}
              </td>
              <td className={tdClass}>
                <span className={`rounded-full px-3 py-1 text-xs font-black ${STATUS_STYLE[transfer.status]}`}>
                  {transferStatusLabel(transfer)}
                </span>
              </td>
              <td className={tdClass}>
                <LinkButton href={`/transfers/${transfer.id}`} tone={yourTurn ? "grape" : "white"} className="min-h-9 px-3 py-1 text-sm">
                  Open
                </LinkButton>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    );
  }

  return (
    <>
      <PageHeader
        emoji="🔁"
        title="Student transfers"
        subtitle="Move a learner to another school, circuit, district or region — with a full approval chain and a sealed footprint at the old school."
        action={<AreaBadge compact />}
      />

      {scope.role === Role.SCHOOL_ADMIN && (
        <div className="mb-6 flex flex-wrap gap-3">
          <LinkButton href="/transfers/new" tone="grape">➕ New transfer request</LinkButton>
          <a href="/api/export/transfers" className="inline-flex min-h-11 items-center rounded-2xl border-[3px] border-ink/10 bg-white px-5 py-2 text-sm font-black text-ink">
            ⬇️ Export CSV
          </a>
        </div>
      )}
      <SearchForm basePath="/transfers" placeholder="Search learner, school or student ID" />

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            emoji="🔁"
            message={
              scope.role === Role.SCHOOL_ADMIN
                ? "No transfer requests yet. Open one to move a learner to another school."
                : "No transfer requests involve your area yet."
            }
          />
        </Card>
      ) : (
        <div className="space-y-8">
          {waiting.length > 0 && (
            <Card tint="sunshine">
              <h2 className="mb-4 text-xl font-black text-ink">✍️ Waiting for your signature ({waiting.length})</h2>
              <TransferTable items={waiting} />
            </Card>
          )}

          {scheduledRows.length > 0 && (
            <Card tint="mint">
              <h2 className="mb-4 text-xl font-black text-ink">🗓️ Approved · awaiting term start ({scheduledRows.length})</h2>
              <p className="mb-4 text-sm font-bold text-ink/60">
                The learner stays at the releasing school until the boundary, then moves automatically.
              </p>
              <TransferTable items={scheduledRows} />
            </Card>
          )}

          <Card tint="sky">
            <h2 className="mb-4 text-xl font-black text-ink">🕓 Open requests ({open.length})</h2>
            {open.length === 0 ? (
              <EmptyState emoji="✅" message="Nothing is waiting on anyone else right now." />
            ) : (
              <TransferTable items={open} />
            )}
          </Card>

          <Card>
            <h2 className="mb-4 text-xl font-black text-ink">📚 Closed requests ({closed.length})</h2>
            {closed.length === 0 ? (
              <EmptyState emoji="🗂️" message="Completed, rejected and cancelled transfers will appear here." />
            ) : (
              <TransferTable items={closed} />
            )}
          </Card>

          <Alert kind="info">
            🔒 Approvals can be collected early, but a learner only moves at the selected term or year boundary.
            The old school keeps a permanent, read-only archive of the learner.
          </Alert>
        </div>
      )}
      <Pagination page={page.page} totalPages={page.totalPages} basePath="/transfers" query={q ? { q } : {}} />
    </>
  );
}
