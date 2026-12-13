import { Role, TransferStatus } from "@prisma/client";
import { notFound } from "next/navigation";
import { cancelTransfer, decideTransfer } from "@/app/transfer-actions";
import { AreaBadge } from "@/components/AreaBadge";
import {
  Alert, Button, Card, Field, LinkButton, PageHeader, StatCard, Table, inputClass, tdClass, thClass,
} from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireScope } from "@/lib/scope";
import { applyDueTransfers } from "@/lib/transfer-runner";
import {
  canDecide, canViewTransfer, decidedApproverIds, isScheduledTransfer, planFromApprovals,
  DECISION_LABEL, SIDE_LABEL, transferStatusLabel, type TransferActor,
} from "@/lib/transfers";

export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<TransferStatus, string> = {
  PENDING: "bg-sunshine/30 text-ink",
  COMPLETED: "bg-mint/20 text-mint",
  REJECTED: "bg-bubblegum/20 text-bubblegum",
  CANCELLED: "bg-ink/10 text-ink/60",
  EXPIRED: "bg-ink/10 text-ink/60",
};

export default async function TransferDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const scope = await requireScope();
  requireRoles(scope, [
    Role.SUPER_ADMIN, Role.REGION_ADMIN, Role.DISTRICT_ADMIN, Role.CIRCUIT_ADMIN, Role.SCHOOL_ADMIN,
  ]);
  const { id } = await params;
  // Read the request only after any boundary-day move has committed.
  await applyDueTransfers();

  const transfer = await prisma.transferRequest.findUnique({
    where: { id },
    include: {
      approvals: { orderBy: { stage: "asc" } },
      archive: { select: { id: true, snapshotHash: true, createdAt: true } },
    },
  });
  if (!transfer) notFound();
  if (!canViewTransfer(scope, transfer)) notFound();

  const actor: TransferActor = {
    id: scope.id,
    name: scope.name,
    role: scope.role,
    regionId: scope.regionId,
    districtId: scope.districtId,
    circuitId: scope.circuitId,
    schoolId: scope.schoolId,
  };
  const plan = planFromApprovals(transfer.approvals);
  const current = plan[transfer.currentStage];
  const scheduled = isScheduledTransfer(transfer);
  const statusLabel = transferStatusLabel(transfer);
  const yourTurn =
    !scheduled &&
    transfer.status === TransferStatus.PENDING &&
    canDecide(plan, transfer.currentStage, decidedApproverIds(transfer.approvals), actor);
  const canCancel =
    transfer.status === TransferStatus.PENDING &&
    (transfer.requestedById === scope.id ||
      scope.role === Role.SUPER_ADMIN ||
      (scope.role === Role.SCHOOL_ADMIN && scope.schoolId === transfer.fromSchoolId));

  return (
    <>
      <PageHeader
        emoji="🔁"
        title={`Transfer · ${transfer.studentName}`}
        subtitle={`${transfer.fromSchoolName} → ${transfer.toSchoolName}`}
        action={<AreaBadge compact />}
      />

      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard emoji="📌" label="Status" value={statusLabel} index={0} />
          <StatCard emoji="🗓️" label="Effective from" value={transfer.effectiveDate.toISOString().slice(0, 10)} index={1} />
          <StatCard emoji="✍️" label="Signatures" value={`${transfer.approvals.filter((item) => item.decision === "APPROVED").length} / ${transfer.totalStages}`} index={2} />
        </div>

        <Card tint={scheduled ? "mint" : transfer.status === TransferStatus.PENDING ? "sunshine" : "white"}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-black text-ink">📋 The move</h2>
            <span className={`rounded-full px-3 py-1 text-xs font-black ${STATUS_STYLE[transfer.status]}`}>
              {statusLabel}
            </span>
          </div>
          <Table>
            <tbody>
              <tr>
                <th className={thClass}>Learner</th>
                <td className={tdClass}>
                  {transfer.studentName}
                  <span className="block text-xs font-bold text-ink/50">Current student ID: {transfer.fromAdmissionNumber}</span>
                </td>
              </tr>
              <tr>
                <th className={thClass}>Releasing</th>
                <td className={tdClass}>{transfer.fromSchoolName} · {transfer.fromClassName} ({transfer.fromClassLevel})</td>
              </tr>
              <tr>
                <th className={thClass}>Receiving</th>
                <td className={tdClass}>{transfer.toSchoolName} · {transfer.toClassName} ({transfer.toClassLevel})</td>
              </tr>
              <tr>
                <th className={thClass}>Reason</th>
                <td className={tdClass}>{transfer.reason}</td>
              </tr>
              <tr>
                <th className={thClass}>Requested by</th>
                <td className={tdClass}>{transfer.requestedByName} · {transfer.createdAt.toISOString().slice(0, 10)}</td>
              </tr>
              {transfer.toAdmissionNumber && (
                <tr>
                  <th className={thClass}>New student ID</th>
                  <td className={tdClass}>
                    <span className="rounded-full bg-mint/20 px-3 py-1 font-black text-mint">{transfer.toAdmissionNumber}</span>
                    <span className="ml-2 text-xs font-bold text-ink/50">issued by {transfer.toSchoolName}</span>
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </Card>

        {scheduled && (
          <Alert kind="info">
            ✅ Every signature is in. The learner stays at {transfer.fromSchoolName} until{" "}
            {transfer.effectiveDate.toISOString().slice(0, 10)}, then moves automatically on the first day of term —
            no manual step is needed on that day.
          </Alert>
        )}

        <Card tint="sky">
          <h2 className="text-xl font-black text-ink">🧭 Approval matrix</h2>
          <ol className="mt-5 space-y-3">
            {plan.map((stage, index) => {
              const approval = transfer.approvals.find((item) => item.stage === stage.stage);
              const state = approval?.decision ?? "PENDING";
              const isCurrent = transfer.status === TransferStatus.PENDING && index === transfer.currentStage;
              const tone =
                state === "APPROVED" ? "border-mint bg-mint/10" :
                state === "REJECTED" ? "border-bubblegum bg-bubblegum/10" :
                isCurrent ? "border-grape bg-grape/5" : "border-ink/10 bg-white";
              return (
                <li key={stage.stage} className={`rounded-2xl border-[3px] p-4 ${tone}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-black text-ink">
                      <span className="mr-2 text-ink/40">#{stage.stage + 1}</span>
                      {stage.title}
                    </p>
                    <span className="text-xs font-black text-ink/60">
                      {isCurrent ? "⏳ Waiting now" : DECISION_LABEL[state as keyof typeof DECISION_LABEL]}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-bold text-ink/50">
                    {SIDE_LABEL[stage.side]}
                    {approval?.approverName ? ` · ${approval.approverName}` : ""}
                    {approval?.decidedAt ? ` · ${approval.decidedAt.toISOString().slice(0, 10)}` : ""}
                  </p>
                  {approval?.comment && <p className="mt-2 text-sm font-semibold text-ink/70">“{approval.comment}”</p>}
                </li>
              );
            })}
          </ol>
        </Card>

        {yourTurn && current && (
          <Card tint="grape">
            <h2 className="text-xl font-black text-ink">✍️ Your decision — {current.title}</h2>
            <p className="mt-1 text-sm font-bold text-ink/60">
              Approving here passes the request to the next officer. On the last stage the move is applied at the
              selected term/year boundary: immediately if that boundary is today, otherwise automatically on the day.
            </p>
            <form action={decideTransfer} className="mt-4 grid gap-4">
              <input type="hidden" name="id" value={transfer.id} />
              <Field label="Comment (optional) 💬" htmlFor="decision-comment">
                <textarea id="decision-comment" name="comment" rows={2} maxLength={400} className={inputClass} placeholder="Records checked, class space confirmed…" />
              </Field>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" name="decision" value="approve" tone="mint">✅ Approve this stage</Button>
                <Button type="submit" name="decision" value="reject" tone="bubblegum">❌ Reject the transfer</Button>
              </div>
            </form>
          </Card>
        )}

        {canCancel && (
          <Card>
            <h2 className="text-xl font-black text-ink">🛑 Cancel this request</h2>
            <p className="mt-1 text-sm font-bold text-ink/60">Cancelling ends the request with no movement. The learner stays at the releasing school.</p>
            <form action={cancelTransfer} className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <input type="hidden" name="id" value={transfer.id} />
              <Field label="Reason (optional)" htmlFor="cancel-reason">
                <input id="cancel-reason" name="reason" maxLength={400} className={inputClass} />
              </Field>
              <Button type="submit" tone="bubblegum">Cancel transfer</Button>
            </form>
          </Card>
        )}

        {transfer.archive && (
          <Card tint="mint">
            <h2 className="text-xl font-black text-ink">🔒 Sealed source archive</h2>
            <p className="mt-2 text-sm font-bold text-ink/70">
              The releasing school keeps this footprint forever. It cannot be edited or deleted.
            </p>
            <p className="mt-1 break-all text-xs font-bold text-ink/50">Fingerprint: {transfer.archive.snapshotHash}</p>
            <div className="mt-4">
              <LinkButton href={`/transfers/archive/${transfer.archive.id}`} tone="white">📖 Open the read-only archive</LinkButton>
            </div>
          </Card>
        )}

        <Alert kind="info">
          🔐 Historical scores and attendance stay tied to the class and school where they were earned. The destination
          school gains the full record, while the old school keeps its own admissions history.
        </Alert>

        <div>
          <LinkButton href="/transfers" tone="white">← All transfers</LinkButton>
        </div>
      </div>
    </>
  );
}
