import { Role } from "@prisma/client";
import { notFound } from "next/navigation";
import { AreaBadge } from "@/components/AreaBadge";
import {
  Alert, Card, LinkButton, PageHeader, StatCard, Table, tdClass, thClass,
} from "@/components/ui";
import { verifySnapshot } from "@/lib/archive";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireScope } from "@/lib/scope";
import { classLabel } from "@/lib/school";
import { canViewTransfer } from "@/lib/transfers";

export const dynamic = "force-dynamic";

type ArchiveSnapshot = {
  capturedAt: string;
  transfer: {
    reason: string;
    effectiveDate: string;
    fromAdmissionNumber: string;
    toAdmissionNumber: string;
    fromClass: { name: string; level: string };
    toClass: { name: string; level: string };
    requestedByName: string;
    requestedAt: string;
  };
  learner: { name: string; email: string; phone: string | null; indexNumber: string | null };
  schools: {
    from: { name: string };
    to: { name: string };
  };
  registrations: Array<{
    admissionNumber: string;
    schoolName: string;
    status: string;
    admittedAt: string;
    leftAt: string | null;
  }>;
  enrollments: Array<{
    year: number;
    active: boolean;
    class: { name: string; level: string; school: { name: string } };
  }>;
  guardians: Array<{ parent: { name: string; email: string; phone: string | null } }>;
  scores: Array<{
    term: string;
    year: number;
    value: number;
    subject: { name: string; code: string };
    class: { name: string; school: { name: string } };
  }>;
  attendance: Array<{
    date: string;
    status: string;
    class: { name: string; school: { name: string } };
  }>;
  submissions: Array<{
    grade: number | null;
    submittedAt: string;
    assignment: { title: string };
  }>;
  approvals: Array<{
    stage: number;
    title: string;
    decision: string;
    approverName: string | null;
    decidedAt: string | null;
    comment: string | null;
  }>;
};

const day = (value: string | null) => (value ? String(value).slice(0, 10) : "—");

export default async function TransferArchivePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const scope = await requireScope();
  requireRoles(scope, [
    Role.SUPER_ADMIN, Role.REGION_ADMIN, Role.DISTRICT_ADMIN, Role.CIRCUIT_ADMIN, Role.SCHOOL_ADMIN,
  ]);
  const { id } = await params;

  const archive = await prisma.transferArchive.findUnique({
    where: { id },
    include: { transfer: true },
  });
  if (!archive) notFound();
  if (!canViewTransfer(scope, archive.transfer)) notFound();

  const snapshot = archive.snapshot as unknown as ArchiveSnapshot;
  const integrityOk = verifySnapshot(archive.snapshot, archive.snapshotHash);

  return (
    <>
      <PageHeader
        emoji="🔒"
        title={`Sealed archive · ${snapshot.learner.name}`}
        subtitle={`${snapshot.schools.from.name} → ${snapshot.schools.to.name}`}
        action={<AreaBadge compact />}
      />

      <div className="space-y-6">
        <Alert kind="success">
          🔒 This footprint is append-only. The database refuses every edit and every delete on this archive, so the
          releasing school always has proof of the learner and the transfer.
        </Alert>

        {integrityOk ? (
          <Alert kind="success">✅ Fingerprint verified: the sealed snapshot matches its recorded SHA-256 hash.</Alert>
        ) : (
          <Alert kind="error">
            ⚠️ Fingerprint mismatch: this archive may have been changed outside the app. Contact the Super Admin.
          </Alert>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard emoji="🧒" label="Learner" value={snapshot.learner.name} index={0} />
          <StatCard emoji="🆔" label="Old student ID" value={snapshot.transfer.fromAdmissionNumber} index={1} />
          <StatCard emoji="✨" label="New student ID" value={snapshot.transfer.toAdmissionNumber} index={2} />
        </div>

        <Card tint="sunshine">
          <h2 className="text-xl font-black text-ink">📋 Transfer record</h2>
          <Table>
            <tbody>
              <tr><th className={thClass}>Released from</th><td className={tdClass}>{snapshot.schools.from.name} · {snapshot.transfer.fromClass.name}</td></tr>
              <tr><th className={thClass}>Received by</th><td className={tdClass}>{snapshot.schools.to.name} · {snapshot.transfer.toClass.name}</td></tr>
              <tr><th className={thClass}>Effective</th><td className={tdClass}>{snapshot.transfer.effectiveDate}</td></tr>
              <tr><th className={thClass}>Reason</th><td className={tdClass}>{snapshot.transfer.reason}</td></tr>
              <tr><th className={thClass}>Requested by</th><td className={tdClass}>{snapshot.transfer.requestedByName} · {day(snapshot.transfer.requestedAt)}</td></tr>
              <tr><th className={thClass}>Sealed at</th><td className={tdClass}>{day(snapshot.capturedAt)}</td></tr>
              <tr><th className={thClass}>Fingerprint</th><td className={`${tdClass} break-all text-xs`}>{archive.snapshotHash}</td></tr>
            </tbody>
          </Table>
        </Card>

        <Card>
          <h2 className="text-xl font-black text-ink">🆔 School registrations</h2>
          <div className="mt-4"><Table>
            <thead><tr><th className={thClass}>School</th><th className={thClass}>Student ID</th><th className={thClass}>Admitted</th><th className={thClass}>Left</th><th className={thClass}>Status</th></tr></thead>
            <tbody>
              {snapshot.registrations.map((registration) => (
                <tr key={`${registration.schoolName}-${registration.admissionNumber}`}>
                  <td className={tdClass}>{registration.schoolName}</td>
                  <td className={tdClass}><span className="font-black">{registration.admissionNumber}</span></td>
                  <td className={tdClass}>{day(registration.admittedAt)}</td>
                  <td className={tdClass}>{day(registration.leftAt)}</td>
                  <td className={tdClass}>{registration.status}</td>
                </tr>
              ))}
            </tbody>
          </Table></div>
        </Card>

        <Card tint="mint">
          <h2 className="text-xl font-black text-ink">🎓 Enrolment history</h2>
          <div className="mt-4"><Table>
            <thead><tr><th className={thClass}>Year</th><th className={thClass}>Class</th><th className={thClass}>School</th><th className={thClass}>Active</th></tr></thead>
            <tbody>
              {snapshot.enrollments.map((enrollment, index) => (
                <tr key={`${enrollment.year}-${enrollment.class.name}-${index}`}>
                  <td className={tdClass}>{enrollment.year}</td>
                  <td className={tdClass}>{classLabel(enrollment.class.name, enrollment.class.level)}</td>
                  <td className={tdClass}>{enrollment.class.school.name}</td>
                  <td className={tdClass}>{enrollment.active ? "Yes" : "Closed"}</td>
                </tr>
              ))}
            </tbody>
          </Table></div>
        </Card>

        <Card tint="sky">
          <h2 className="text-xl font-black text-ink">📝 Results carried with the learner</h2>
          {snapshot.scores.length === 0 ? (
            <p className="mt-3 text-sm font-bold text-ink/60">No scores were recorded before the move.</p>
          ) : (
            <div className="mt-4"><Table>
              <thead><tr><th className={thClass}>Year</th><th className={thClass}>Term</th><th className={thClass}>Subject</th><th className={thClass}>Class / school earned</th><th className={thClass}>Total</th></tr></thead>
              <tbody>
                {snapshot.scores.map((score, index) => (
                  <tr key={`${score.year}-${score.term}-${score.subject.code}-${index}`}>
                    <td className={tdClass}>{score.year}</td>
                    <td className={tdClass}>{score.term}</td>
                    <td className={tdClass}>{score.subject.name}</td>
                    <td className={tdClass}>{score.class.name} · {score.class.school.name}</td>
                    <td className={tdClass}>{score.value}%</td>
                  </tr>
                ))}
              </tbody>
            </Table></div>
          )}
        </Card>

        <Card>
          <h2 className="text-xl font-black text-ink">👨‍👩‍👧 Guardians</h2>
          {snapshot.guardians.length === 0 ? (
            <p className="mt-3 text-sm font-bold text-ink/60">No guardian was linked at the time of the move.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {snapshot.guardians.map((link) => (
                <li key={link.parent.email} className="rounded-2xl border-[3px] border-ink/10 bg-white px-4 py-3 text-sm font-semibold text-ink">
                  <span className="font-black">{link.parent.name}</span> · {link.parent.email}
                  {link.parent.phone ? ` · ${link.parent.phone}` : ""}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs font-bold text-ink/50">
            Guardians stay linked to the learner and are not moved to the new school automatically.
          </p>
        </Card>

        <Card>
          <h2 className="text-xl font-black text-ink">✍️ Approval record</h2>
          <ol className="mt-4 space-y-2">
            {snapshot.approvals.map((approval) => (
              <li key={approval.stage} className="rounded-2xl border-[3px] border-ink/10 bg-white p-4 text-sm">
                <p className="font-black text-ink">#{approval.stage + 1} {approval.title}</p>
                <p className="text-xs font-bold text-ink/50">
                  {approval.decision} · {approval.approverName ?? "—"} · {day(approval.decidedAt)}
                </p>
                {approval.comment && <p className="mt-1 font-semibold text-ink/70">“{approval.comment}”</p>}
              </li>
            ))}
          </ol>
        </Card>

        <div className="flex flex-wrap gap-3">
          <LinkButton href={`/transfers/${archive.transferId}`} tone="white">← Back to the request</LinkButton>
        </div>
      </div>
    </>
  );
}
