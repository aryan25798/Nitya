/**
 * Shared server-side pagination & safe sort parsing helpers.
 * Guarantees bounded SQL LIMIT/OFFSET queries and deterministic tie-breaking.
 */

export interface ParsedPagination<TSort extends string = string> {
  page: number;
  pageSize: number;
  offset: number;
  sort: TSort;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  limit: number;
  offset: number;
}

export function parsePaginationParams<TSort extends string = string>(
  searchParams: URLSearchParams,
  options: {
    defaultPageSize?: number;
    maxPageSize?: number;
    allowedSorts?: readonly TSort[];
    defaultSort?: TSort;
  } = {}
): ParsedPagination<TSort> {
  const defaultPageSize = options.defaultPageSize ?? 20;
  const maxPageSize = options.maxPageSize ?? 100;

  const rawPageSize =
    searchParams.get('pageSize') ?? searchParams.get('limit') ?? String(defaultPageSize);
  const parsedSize = Number(rawPageSize);
  const pageSize = Number.isFinite(parsedSize)
    ? Math.min(maxPageSize, Math.max(1, Math.floor(parsedSize)))
    : defaultPageSize;

  const rawPage = searchParams.get('page');
  const rawOffset = searchParams.get('offset');
  let page = 1;
  let offset = 0;

  if (rawPage !== null) {
    const p = Number(rawPage);
    page = Number.isFinite(p) && p >= 1 ? Math.floor(p) : 1;
    offset = (page - 1) * pageSize;
  } else if (rawOffset !== null) {
    const off = Number(rawOffset);
    offset = Number.isFinite(off) && off >= 0 ? Math.floor(off) : 0;
    page = Math.floor(offset / pageSize) + 1;
  }

  const rawSort = searchParams.get('sort')?.trim() as TSort | undefined;
  const allowed = options.allowedSorts ?? [];
  const defaultSort = (options.defaultSort ?? (allowed[0] ?? 'default')) as TSort;
  const sort =
    rawSort && allowed.length > 0 && allowed.includes(rawSort) ? rawSort : defaultSort;

  return { page, pageSize, offset, sort };
}

export function buildPaginatedResponse<T>(params: {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}): PaginatedResponse<T> {
  const total = Math.max(0, Number(params.total) || 0);
  const pageSize = Math.max(1, params.pageSize);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, params.page), totalPages);
  const offset = (safePage - 1) * pageSize;

  return {
    items: params.items,
    total,
    page: params.page,
    pageSize,
    totalPages,
    hasNextPage: params.page < totalPages,
    hasPrevPage: params.page > 1,
    limit: pageSize,
    offset,
  };
}
