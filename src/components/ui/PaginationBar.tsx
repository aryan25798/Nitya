'use client';

import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useLanguage } from '@/components/i18n/LanguageContext';

const PAGE_SIZES = [10, 20, 50, 100] as const;

interface PaginationBarProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages?: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  storageKey?: string;
  variant?: 'sanctuary' | 'admin';
  loading?: boolean;
}

export default function PaginationBar({
  page,
  pageSize,
  total,
  totalPages: totalPagesProp,
  onPageChange,
  onPageSizeChange,
  storageKey,
  variant = 'sanctuary',
  loading = false,
}: PaginationBarProps) {
  const { dict } = useLanguage();
  const totalPages = Math.max(1, totalPagesProp ?? Math.ceil(total / Math.max(1, pageSize)));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  useEffect(() => {
    if (!storageKey || !onPageSizeChange) return;
    try {
      const saved = Number(localStorage.getItem(storageKey));
      if (PAGE_SIZES.includes(saved as (typeof PAGE_SIZES)[number]) && saved !== pageSize) {
        onPageSizeChange(saved);
      }
    } catch {
      // ignore storage restrictions
    }
    // run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSizeChange = (next: number) => {
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, String(next));
      } catch {
        // ignore
      }
    }
    onPageSizeChange?.(next);
  };

  if (total === 0) return null;

  const isAdmin = variant === 'admin';
  const btnCls = isAdmin
    ? 'inline-flex items-center justify-center min-w-[40px] h-10 sm:min-w-[34px] sm:h-8 px-2 border border-[#3a3027] bg-[#181411] text-[#cec0af] hover:border-[#d4a853]/70 hover:text-[#f2eae0] disabled:opacity-35 disabled:pointer-events-none transition-colors text-xs'
    : 'inline-flex items-center justify-center min-w-[40px] h-10 sm:min-w-[34px] sm:h-8 px-2 rounded-full border border-border-subtle text-text-secondary hover:border-accent-gold hover:text-text-primary disabled:opacity-35 disabled:pointer-events-none transition-colors text-xs';

  const selectCls = isAdmin
    ? 'h-10 sm:h-8 px-2 border border-[#3a3027] bg-[#110f0d] text-[#e0d3c2] text-sm sm:text-xs focus:outline-none focus:border-[#d4a853]'
    : 'h-10 sm:h-8 px-2 bg-transparent border-b border-border-strong text-text-primary text-sm sm:text-xs focus:outline-none focus:border-accent-primary';

  const rangeText = dict.pagination.showingRange
    .replace('{start}', String(start))
    .replace('{end}', String(end))
    .replace('{total}', String(total));

  const pageOfText = dict.pagination.pageOf
    .replace('{page}', String(page))
    .replace('{totalPages}', String(totalPages));

  return (
    <nav
      aria-label="Pagination"
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t text-xs ${
        isAdmin ? 'border-[#2d2620] text-[#a69684]' : 'border-border-subtle text-text-muted'
      }`}
    >
      <div className="flex items-center justify-between sm:justify-start gap-3">
        <span className="tabular-nums">{rangeText}</span>
        {onPageSizeChange && (
          <label className="inline-flex items-center gap-2 shrink-0">
            <span className="sr-only sm:not-sr-only">{dict.pagination.perPage}</span>
            <select
              aria-label={dict.pagination.perPage}
              value={pageSize}
              disabled={loading}
              onChange={(e) => handleSizeChange(Number(e.target.value))}
              className={selectCls}
            >
              {PAGE_SIZES.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-1.5">
        <button
          type="button"
          className={btnCls}
          disabled={loading || page <= 1}
          onClick={() => onPageChange(1)}
          aria-label={dict.pagination.first}
          title={dict.pagination.first}
        >
          <ChevronsLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          className={btnCls}
          disabled={loading || page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          aria-label={dict.pagination.previous}
          title={dict.pagination.previous}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <span className="px-2.5 tabular-nums whitespace-nowrap font-medium text-[11px]">
          {pageOfText}
        </span>
        <button
          type="button"
          className={btnCls}
          disabled={loading || page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          aria-label={dict.pagination.next}
          title={dict.pagination.next}
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          className={btnCls}
          disabled={loading || page >= totalPages}
          onClick={() => onPageChange(totalPages)}
          aria-label={dict.pagination.last}
          title={dict.pagination.last}
        >
          <ChevronsRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </nav>
  );
}
