import { Sidebar } from "@/components/Sidebar";
import { getAreaLabel } from "@/lib/area";
import { navForRole } from "@/lib/navigation";
import { ROLE_LABEL } from "@/lib/roles";
import { requireScope } from "@/lib/scope";
import { applyDueTransfers } from "@/lib/transfer-runner";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const scope = await requireScope();
  // A fully-approved transfer whose term/year boundary has arrived is applied
  // before any page renders, so the learner moves exactly at the boundary. A
  // failure here must never take the signed-in app down; /api/transfers/due
  // retries from a scheduler.
  try {
    await applyDueTransfers();
  } catch (error) {
    console.error("[transfers] boundary check failed", error);
  }
  const area = await getAreaLabel(scope);

  return (
    <div className="flex min-h-screen">
      <Sidebar
        items={navForRole(scope.role)}
        user={{ name: scope.name, emoji: scope.emoji ?? "🙂", roleLabel: ROLE_LABEL[scope.role] }}
        area={area}
      />
      <main className="min-w-0 flex-1 px-4 pb-12 pt-20 sm:px-7 sm:pt-10 lg:px-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
