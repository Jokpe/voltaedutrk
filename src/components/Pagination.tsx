import Link from "next/link";

/** Accessible pagination bar for the server-rendered list pages. */
export function Pagination({
  page,
  totalPages,
  basePath,
  query,
}: {
  page: number;
  totalPages: number;
  basePath: string;
  query?: Record<string, string>;
}) {
  if (totalPages <= 1) return null;
  const href = (target: number) => {
    const params = new URLSearchParams(query ?? {});
    params.set("page", String(target));
    return `${basePath}?${params.toString()}`;
  };
  const pages = Array.from(
    new Set([1, page - 1, page, page + 1, totalPages].filter((n) => n >= 1 && n <= totalPages))
  ).sort((a, b) => a - b);

  return (
    <nav className="mt-6 flex flex-wrap items-center justify-center gap-2" aria-label="Pages">
      {page > 1 && (
        <Link className="rounded-2xl border-[3px] border-ink/10 bg-white px-4 py-2 text-sm font-black text-ink" href={href(page - 1)}>
          - Previous
        </Link>
      )}
      {pages.map((target, index) => (
        <span key={target} className="flex items-center gap-2">
          {index > 0 && target - pages[index - 1] > 1 && <span aria-hidden="true">...</span>}
          <Link
            href={href(target)}
            aria-current={target === page ? "page" : undefined}
            className={`rounded-2xl border-[3px] px-4 py-2 text-sm font-black ${
              target === page ? "border-grape bg-grape text-white" : "border-ink/10 bg-white text-ink"
            }`}
          >
            {target}
          </Link>
        </span>
      ))}
      {page < totalPages && (
        <Link className="rounded-2xl border-[3px] border-ink/10 bg-white px-4 py-2 text-sm font-black text-ink" href={href(page + 1)}>
          Next -
        </Link>
      )}
    </nav>
  );
}

/** A compact GET form that keeps the current path and resets pagination. */
export function SearchForm({ basePath, placeholder = "Search", hidden = {} }: {
  basePath: string;
  placeholder?: string;
  hidden?: Record<string, string>;
}) {
  return (
    <form action={basePath} method="get" className="mb-5 flex flex-wrap gap-2">
      {Object.entries(hidden).map(([key, value]) => (
        <input key={key} type="hidden" name={key} value={value} />
      ))}
      <input
        type="search"
        name="q"
        aria-label={placeholder}
        placeholder={placeholder}
        className="min-w-56 flex-1 rounded-2xl border-[3px] border-ink/15 bg-white px-4 py-2 text-sm font-semibold text-ink"
      />
      <button type="submit" className="rounded-2xl border-[3px] border-ink/10 bg-grape px-5 py-2 text-sm font-black text-white">
        Search
      </button>
    </form>
  );
}
