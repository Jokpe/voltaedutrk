/** Small, dependency-free helpers for server-rendered list pages. */

export const PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 100;

export type PageParams = Record<string, string | string[] | undefined>;

export function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function pageNumber(value: string | string[] | undefined): number {
  const parsed = Number.parseInt(firstValue(value), 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 10_000) : 1;
}

export function pageRange(page: number, total: number, pageSize = PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, totalPages);
  return {
    page: current,
    totalPages,
    skip: (current - 1) * pageSize,
    take: pageSize,
  };
}

export function searchTerm(value: string | string[] | undefined): string {
  return firstValue(value).trim().slice(0, 120);
}
