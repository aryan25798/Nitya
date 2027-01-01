'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Clock } from 'lucide-react';
import { useLanguage } from '@/components/i18n/LanguageContext';
import { useCompanionPageContext } from '@/components/user/CompanionContext';
import SearchInput from '@/components/ui/SearchInput';
import PaginationBar from '@/components/ui/PaginationBar';

export interface PujaSummary {
  slug: string;
  title: string;
  deity: string;
  duration_minutes: number;
  difficulty: string;
  overview: string;
}

export default function PujaDirectoryClient({ initialItems }: { initialItems: PujaSummary[] }) {
  const { dict } = useLanguage();
  useCompanionPageContext({ page: 'puja' });

  const [items, setItems] = useState<PujaSummary[]>(initialItems);
  const [total, setTotal] = useState(initialItems.length);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [difficulty, setDifficulty] = useState('all');
  const [sort, setSort] = useState<'title_asc' | 'duration_asc' | 'duration_desc'>('title_asc');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
          sort,
        });
        if (difficulty !== 'all') params.set('difficulty', difficulty);
        if (search.trim()) params.set('q', search.trim());
        const res = await fetch(`/api/pujas?${params.toString()}`, { signal: controller.signal });
        if (!res.ok) throw new Error('Failed');
        const data = await res.json();
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') setItems([]);
      } finally {
        setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [page, pageSize, difficulty, sort, search]);

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-subtle pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="editorial-eyebrow">{dict.puja.eyebrow}</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-text-primary">
            {dict.puja.title}
          </h1>
          <p className="text-sm sm:text-base text-text-secondary font-serif">{dict.puja.subtitle}</p>
        </div>
        <div className="text-right">
          <span className="font-display text-4xl font-semibold text-text-primary tabular-nums">{total}</span>
          <span className="block text-[10px] uppercase tracking-[0.22em] text-text-muted">Guided Vidhis</span>
        </div>
      </div>

      {/* Search & Filter Row */}
      <div className="flex flex-col sm:flex-row gap-4 sm:items-end">
        <SearchInput
          value={search}
          onChange={(v) => {
            setPage(1);
            setSearch(v);
          }}
          placeholder="Search puja vidhi or deity…"
          loading={loading}
          className="flex-1"
        />
        <div className="flex items-center gap-3 shrink-0">
          <select
            value={difficulty}
            aria-label="Difficulty"
            onChange={(e) => {
              setPage(1);
              setDifficulty(e.target.value);
            }}
            className="py-2.5 px-2 bg-transparent border-b border-border-strong text-xs font-medium text-text-primary focus:outline-none"
          >
            <option value="all">All Levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="traditional">Traditional</option>
          </select>
          <select
            value={sort}
            aria-label={dict.crud.sortLabel}
            onChange={(e) => {
              setPage(1);
              setSort(e.target.value as typeof sort);
            }}
            className="py-2.5 px-2 bg-transparent border-b border-border-strong text-xs font-medium text-text-primary focus:outline-none"
          >
            <option value="title_asc">Title A–Z</option>
            <option value="duration_asc">Shortest First</option>
            <option value="duration_desc">Longest First</option>
          </select>
        </div>
      </div>

      {/* Numbered Editorial Ritual Index */}
      {items.length === 0 && !loading ? (
        <div className="border-y border-border-subtle py-12 text-center text-xs text-text-muted">
          {dict.search.noResults}
        </div>
      ) : (
        <div className="divide-y divide-border-subtle border-b border-border-subtle">
          {items.map((p, idx) => (
            <Link
              key={p.slug}
              href={`/puja/${p.slug}`}
              className="group py-7 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-start hover:bg-bg-surface/35 px-2 -mx-2 transition-colors"
            >
              <div className="md:col-span-2 flex md:flex-col items-baseline gap-2 md:gap-1">
                <span className="font-mono text-xs text-accent-gold">
                  {String((page - 1) * pageSize + idx + 1).padStart(2, '0')}
                </span>
                <span className="text-xs uppercase tracking-[0.18em] text-accent-sandalwood">
                  {p.deity}
                </span>
              </div>
              <div className="md:col-span-7 space-y-1.5">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-text-primary group-hover:text-accent-primary transition-colors">
                  {p.title}
                </h2>
                <p className="text-sm text-text-secondary font-serif line-clamp-2 max-w-xl">
                  {p.overview}
                </p>
              </div>
              <div className="md:col-span-3 flex md:flex-col items-center md:items-end justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-text-muted tabular-nums">
                  <Clock className="w-3.5 h-3.5" /> {p.duration_minutes} min •{' '}
                  <span className="capitalize">{p.difficulty}</span>
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-accent-primary">
                  {dict.puja.openGuide}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <PaginationBar
        page={page}
        pageSize={pageSize}
        total={total}
        totalPages={totalPages}
        loading={loading}
        storageKey="nd_puja_ps"
        onPageChange={setPage}
        onPageSizeChange={(sz) => {
          setPageSize(sz);
          setPage(1);
        }}
      />
    </div>
  );
}
