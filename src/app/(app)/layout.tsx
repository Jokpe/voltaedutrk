import { Sidebar } from "@/components/Sidebar";
import { getAreaLabel } from "@/lib/area";
import { navForRole } from "@/lib/navigation";
import { ROLE_LABEL } from "@/lib/roles";
import { requireScope } from "@/lib/scope";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const scope = await requireScope();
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
