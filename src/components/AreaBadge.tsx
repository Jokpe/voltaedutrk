import Link from "next/link";
import { getAreaChain, getAreaLabel } from "@/lib/area";
import { requireScope } from "@/lib/scope";

/** Shows the signed-in admin's own region / district / circuit / school names. */
export async function AreaBadge({ compact = false }: { compact?: boolean }) {
  const scope = await requireScope();
  const chain = await getAreaChain(scope);
  if (chain.length === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-grape/10 px-3 py-1.5 text-xs font-black text-grape">
        🌐 National
      </span>
    );
  }

  if (compact) {
    return (
      <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-sunshine/30 px-3 py-1.5 text-xs font-black text-ink">
        <span aria-hidden>{chain[chain.length - 1].emoji}</span>
        <span className="truncate">{chain[chain.length - 1].label}</span>
      </span>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {chain.map((node, index) => (
        <span key={node.id} className="flex items-center gap-1.5">
          {index > 0 && <span className="font-black text-ink/30">›</span>}
          <span className="rounded-full border-2 border-ink/10 bg-white px-3 py-1 text-xs font-extrabold text-ink">
            <span aria-hidden className="mr-1">
              {node.emoji}
            </span>
            {node.label}
          </span>
        </span>
      ))}
    </div>
  );
}

export async function AreaFooter() {
  const scope = await requireScope();
  const label = await getAreaLabel(scope);
  return (
    <Link
      href="/profile"
      className="block truncate rounded-xl bg-cream px-3 py-2 text-center text-xs font-extrabold text-ink/70 hover:bg-sunshine/25"
    >
      📍 Your area: {label}
    </Link>
  );
}
