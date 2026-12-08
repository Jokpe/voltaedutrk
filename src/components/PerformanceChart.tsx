import { Card, EmptyState } from "@/components/ui";

export type ChartRow = { label: string; value: number; detail?: string };

const BARS = [
  "bg-grape",
  "bg-mint",
  "bg-sunshine",
  "bg-bubblegum",
  "bg-sky",
  "bg-tangerine",
];

/** A friendly, responsive bar chart — no chart library, no client JavaScript. */
export function PerformanceChart({
  title,
  rows,
  emptyMessage = "No marks recorded yet.",
}: {
  title: string;
  rows: ChartRow[];
  emptyMessage?: string;
}) {
  const average = rows.length
    ? rows.reduce((sum, row) => sum + row.value, 0) / rows.length
    : null;

  return (
    <Card tint="sky">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-black text-ink">📈 {title}</h2>
        {average !== null && (
          <span className="rounded-full bg-grape px-4 py-1.5 text-sm font-black text-white">
            Class average {average.toFixed(1)}%
          </span>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="mt-5">
          <EmptyState emoji="📊" message={emptyMessage} />
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {rows.map((row, index) => (
            <div key={row.label}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-sm font-black text-ink">
                <span className="truncate">{row.label}</span>
                <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-xs text-grape">
                  {Math.round(row.value)}%{row.detail ? ` · ${row.detail}` : ""}
                </span>
              </div>
              <div className="h-6 overflow-hidden rounded-full border-2 border-ink/10 bg-white/70">
                <div
                  className={`h-full rounded-full transition-all ${BARS[index % BARS.length]}`}
                  style={{ width: `${Math.min(100, Math.max(0, row.value))}%` }}
                  role="img"
                  aria-label={`${row.label}: ${Math.round(row.value)} percent`}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
