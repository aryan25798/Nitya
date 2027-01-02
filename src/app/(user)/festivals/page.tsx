'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarPlus } from 'lucide-react';
import { buildFestivalPrepIcs, downloadIcsFile } from '@/lib/reminders/ics';
import { useCompanionPageContext } from '@/components/user/CompanionContext';
import { useLanguage } from '@/components/i18n/LanguageContext';
import SearchInput from '@/components/ui/SearchInput';
import PaginationBar from '@/components/ui/PaginationBar';

interface Festival {
  id: string;
  slug: string;
  name: string;
  festival_date: string;
  category: string;
  deity: string | null;
  tithi_name: string | null;
  description: string;
  observance_notes: string | null;
  recommended_scripture_slugs: string[];
}

export default function FestivalsPage() {
  const { dict, language } = useLanguage();
  useCompanionPageContext({ page: 'festivals' });
  const [items, setItems] = useState<Festival[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sort, setSort] = useState<'date_asc' | 'date_desc' | 'name_asc'>('date_asc');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          category,
          page: String(page),
          pageSize: String(pageSize),
          sort,
        });
        if (search.trim()) params.set('q', search.trim());
        const res = await fetch(`/api/festivals?${params.toString()}`, { signal: controller.signal });
        if (!res.ok) throw new Error('Failed');
        const d = await res.json();
        setItems(d.items ?? []);
        setTotal(d.total ?? 0);
        setTotalPages(d.totalPages ?? 1);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') setItems([]);
      } finally {
        setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [category, search, page, pageSize, sort]);

  const today = new Date().toISOString().slice(0, 10);
  const nextUp = page === 1 && !search.trim() ? items.find((f) => f.festival_date >= today) : undefined;

  const exportFestivalCalendar = (f: Festival) => {
    const ics = buildFestivalPrepIcs({
      name: f.name,
      festivalDate: f.festival_date,
      description: `${f.description}${f.observance_notes ? ` | Prep: ${f.observance_notes}` : ''}`,
      language,
    });
    downloadIcsFile(`nityadham-${f.slug}.ics`, ics);
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-subtle pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="editorial-eyebrow">{dict.festivals.eyebrow}</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-text-primary">
            {dict.festivals.title}
          </h1>
          <p className="text-sm sm:text-base text-text-secondary font-serif">
            {dict.festivals.subtitle}
          </p>
        </div>
        <div className="text-right">
          <span className="font-display text-4xl font-semibold text-text-primary tabular-nums">{total}</span>
          <span className="block text-[10px] uppercase tracking-[0.22em] text-text-muted">Observances</span>
        </div>
      </div>

      {/* Sculptural Next Observance Slab */}
      {nextUp && (
        <section className="sanctuary-slab rounded-2xl p-7 sm:p-9 flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="text-[11px] uppercase tracking-[0.24em] text-[#d4a853] font-medium block">
              Next Observance • {nextUp.festival_date}
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#f5efe6]">
              {nextUp.name}
            </h2>
            <p className="text-sm text-[#c4b49f] font-serif leading-relaxed">{nextUp.description}</p>
          </div>
          <button
            type="button"
            onClick={() => exportFestivalCalendar(nextUp)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#d4a853] hover:bg-[#e3ba68] text-[#161210] text-xs font-semibold transition-colors shrink-0"
          >
            <CalendarPlus className="w-4 h-4" /> Add T-1 Prep Alert (.ics)
          </button>
        </section>
      )}

      {/* Search & Sort Controls */}
      <div className="flex flex-col sm:flex-row gap-4 sm:items-end">
        <SearchInput
          value={search}
          onChange={(v) => {
            setPage(1);
            setSearch(v);
          }}
          placeholder="Search festivals, vrats, deities, or tithis…"
          loading={loading}
          className="flex-1"
        />
        <select
          value={sort}
          aria-label={dict.crud.sortLabel}
          onChange={(e) => {
            setPage(1);
            setSort(e.target.value as typeof sort);
          }}
          className="py-2.5 px-2 bg-transparent border-b border-border-strong text-xs font-medium text-text-primary focus:outline-none shrink-0"
        >
          <option value="date_asc">Earliest First</option>
          <option value="date_desc">Latest First</option>
          <option value="name_asc">Name A–Z</option>
        </select>
      </div>

      {/* Underline Category Tabs */}
      <div className="flex items-center gap-5 sm:gap-6 overflow-x-auto no-scrollbar border-b border-border-subtle -mx-4 px-4 sm:mx-0 sm:px-0">
        {['all', 'festival', 'ekadashi', 'purnima', 'jayanti', 'pradosh'].map((c) => {
          const active = category === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => {
                setPage(1);
                setCategory(c);
              }}
              className={`relative pb-3 pt-1 min-h-[44px] inline-flex items-center text-xs capitalize whitespace-nowrap transition-colors shrink-0 ${
                active ? 'text-text-primary font-semibold' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              {c}
              {active && (
                <span aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[2px] bg-accent-primary" />
              )}
            </button>
          );
        })}
      </div>

      {/* Vertical Editorial Timeline Spine */}
      {items.length === 0 && !loading ? (
        <div className="border-y border-border-subtle py-12 text-center text-xs text-text-muted">
          {dict.search.noResults}
        </div>
      ) : (
        <div className="divide-y divide-border-subtle border-b border-border-subtle">
          {items.map((f) => {
            const dt = new Date(`${f.festival_date}T00:00:00`);
            const day = Number.isNaN(dt.getTime()) ? f.festival_date : String(dt.getDate()).padStart(2, '0');
            const month = Number.isNaN(dt.getTime())
              ? ''
              : dt.toLocaleString('en-US', { month: 'short' }).toUpperCase();
            return (
              <article
                key={f.id}
                className="py-7 grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-8 items-start"
              >
                <div className="md:col-span-2 flex md:flex-col items-baseline gap-2 md:gap-0.5">
                  <span className="font-display text-4xl font-semibold text-text-primary tabular-nums leading-none">
                    {day}
                  </span>
                  <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent-gold">
                    {month}
                  </span>
                  <span className="text-[11px] text-text-muted md:mt-1 capitalize">{f.category}</span>
                </div>

                <div className="md:col-span-10 space-y-2.5 md:border-l md:border-border-subtle md:pl-8">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold text-text-primary">
                      {f.name}
                    </h2>
                    <button
                      type="button"
                      onClick={() => exportFestivalCalendar(f)}
                      className="inline-flex items-center gap-1.5 text-xs text-text-secondary hover:text-accent-primary transition-colors"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" /> Add .ics
                    </button>
                  </div>
                  {f.tithi_name && (
                    <p className="text-xs uppercase tracking-[0.14em] text-accent-sandalwood">
                      {f.tithi_name} {f.deity ? `• ${f.deity}` : ''}
                    </p>
                  )}
                  <p className="text-sm text-text-secondary font-serif leading-relaxed max-w-2xl">
                    {f.description}
                  </p>
                  {f.observance_notes && (
                    <p className="text-xs text-text-muted italic">{f.observance_notes}</p>
                  )}
                  {Array.isArray(f.recommended_scripture_slugs) &&
                    f.recommended_scripture_slugs.length > 0 && (
                      <div className="flex flex-wrap gap-3 pt-1">
                        {f.recommended_scripture_slugs.map((slug) => (
                          <Link
                            key={slug}
                            href={`/reader/${slug}`}
                            className="text-xs font-medium text-accent-primary border-b border-border-strong hover:border-accent-primary pb-0.5 capitalize transition-colors"
                          >
                            {slug.replace(/-/g, ' ')} →
                          </Link>
                        ))}
                      </div>
                    )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <PaginationBar
        page={page}
        pageSize={pageSize}
        total={total}
        totalPages={totalPages}
        loading={loading}
        storageKey="nd_festivals_ps"
        onPageChange={setPage}
        onPageSizeChange={(sz) => {
          setPageSize(sz);
          setPage(1);
        }}
      />
    </div>
  );
}
