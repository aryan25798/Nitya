'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, BookOpen, Check, Compass, ShieldCheck } from 'lucide-react';
import { idbGetAll } from '@/lib/offline/idb';
import { useCompanionPageContext } from '@/components/user/CompanionContext';
import { useLanguage } from '@/components/i18n/LanguageContext';
import SearchInput from '@/components/ui/SearchInput';
import PaginationBar from '@/components/ui/PaginationBar';

interface ScriptureItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  category: string;
  deity: string | null;
  original_language: string;
  summary: string | null;
  duration_minutes: number;
  verification_status: string;
  verse_count: number;
  source_name: string | null;
}

const CATEGORIES = [
  { key: 'all', label: 'All' },
  { key: 'chalisa', label: 'Chalisa' },
  { key: 'stotram', label: 'Stotram' },
  { key: 'mantra', label: 'Mantra' },
  { key: 'aarti', label: 'Aarti' },
  { key: 'bhagavad_gita', label: 'Bhagavad Gita' },
  { key: 'upanishads', label: 'Upanishads' },
  { key: 'suktam', label: 'Suktam' },
];

const DEITIES = ['All', 'Hanuman', 'Shiva', 'Vishnu', 'Krishna', 'Lakshmi', 'Ganesha', 'Rama'];

const JOURNEYS = [
  {
    title: '7-Day Daily Calm',
    desc: 'Begin gently with 5-minute dawn mantras and Gita reflections.',
    href: '/reader/gayatri-mantra',
    dark: true,
  },
  {
    title: 'Hanuman Bhakti Path',
    desc: 'Recite the complete 43-verse Hanuman Chalisa with sourced meanings.',
    href: '/reader/hanuman-chalisa',
    dark: false,
  },
];

export default function SacredLibraryPage() {
  const { dict } = useLanguage();
  useCompanionPageContext({ page: 'library' });
  const [items, setItems] = useState<ScriptureItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [sort, setSort] = useState<'featured' | 'title_asc' | 'title_desc' | 'duration_asc' | 'newest'>('featured');
  const [offlineSlugs, setOfflineSlugs] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState('all');
  const [deity, setDeity] = useState('All');
  const [offlineOnly, setOfflineOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState('all');

  useEffect(() => {
    idbGetAll<{ slug: string }>('scriptures')
      .then((rows) => setOfflineSlugs(new Set(rows.map((r) => r.slug))))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
          sort,
        });
        if (category !== 'all') params.set('category', category);
        if (deity !== 'All') params.set('deity', deity);
        if (language !== 'all') params.set('language', language);
        if (search.trim()) params.set('q', search.trim());
        const res = await fetch(`/api/scriptures?${params.toString()}`, { signal: controller.signal });
        if (!res.ok) throw new Error('Failed to load library');
        const data = await res.json();
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setItems([]);
          setError('Could not load scriptures right now. Please try again.');
        }
      } finally {
        setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [category, deity, search, language, page, pageSize, sort]);

  const visibleItems = offlineOnly ? items.filter((item) => offlineSlugs.has(item.slug)) : items;

  const resetToFirstPage = (fn: () => void) => {
    setPage(1);
    fn();
  };

  return (
    <div className="space-y-10">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-border-subtle pb-7">
        <div className="space-y-2 max-w-2xl">
          <p className="editorial-eyebrow">{dict.library.eyebrow}</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-text-primary">
            {dict.library.title}
          </h1>
          <p className="text-sm sm:text-base text-text-secondary font-serif">
            {dict.library.subtitle}
          </p>
        </div>
        <div className="text-right">
          <span className="font-display text-4xl font-semibold text-text-primary tabular-nums">
            {offlineOnly ? visibleItems.length : total}
          </span>
          <span className="block text-[10px] uppercase tracking-[0.22em] text-text-muted">
            Verified Texts
          </span>
        </div>
      </div>

      {/* Contrasting Guided Journey Folio Strips (Horizontal snap carousel on mobile) */}
      <div className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar gap-3 -mx-4 px-4 md:mx-0 md:px-0 md:grid md:grid-cols-2 md:gap-5">
        {JOURNEYS.map((j) => (
          <Link
            key={j.title}
            href={j.href}
            className={`group snap-start shrink-0 w-[84vw] max-w-[340px] md:w-auto md:max-w-none rounded-2xl p-5 sm:p-6 flex items-center justify-between gap-4 transition-all ${
              j.dark
                ? 'sanctuary-slab hover:border-[#d4a853]/60'
                : 'bg-bg-surface/80 border border-border-subtle hover:border-accent-gold'
            }`}
          >
            <div className="space-y-1.5">
              <span
                className={`inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.22em] font-medium ${
                  j.dark ? 'text-[#d4a853]' : 'text-accent-sandalwood'
                }`}
              >
                <Compass className="w-3 h-3" /> {dict.library.journeysTitle}
              </span>
              <h2
                className={`font-display text-2xl font-semibold ${
                  j.dark ? 'text-[#f5efe6]' : 'text-text-primary'
                }`}
              >
                {j.title}
              </h2>
              <p className={`text-xs font-serif ${j.dark ? 'text-[#c4b5a2]' : 'text-text-secondary'}`}>
                {j.desc}
              </p>
            </div>
            <ArrowUpRight
              className={`w-5 h-5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                j.dark ? 'text-[#d4a853]' : 'text-accent-primary'
              }`}
            />
          </Link>
        ))}
      </div>

      {/* Editorial Hairline Search & Filter Bar */}
      <div className="space-y-5">
        <div className="flex flex-col md:flex-row gap-4 md:items-end">
          <SearchInput
            value={search}
            onChange={(val) => resetToFirstPage(() => setSearch(val))}
            placeholder={dict.library.searchPlaceholder}
            ariaLabel={dict.library.searchPlaceholder}
            loading={loading}
            className="flex-1"
          />
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <select
              value={language}
              onChange={(e) => resetToFirstPage(() => setLanguage(e.target.value))}
              aria-label={dict.library.allLanguages}
              className="py-2.5 px-2 bg-transparent border-b border-border-strong text-xs font-medium text-text-primary focus:outline-none"
            >
              <option value="all">{dict.library.allLanguages}</option>
              <option value="Sanskrit">Sanskrit</option>
              <option value="Hindi">Hindi</option>
              <option value="Awadhi">Awadhi</option>
            </select>
            <select
              value={sort}
              onChange={(e) => resetToFirstPage(() => setSort(e.target.value as typeof sort))}
              aria-label={dict.crud.sortLabel}
              className="py-2.5 px-2 bg-transparent border-b border-border-strong text-xs font-medium text-text-primary focus:outline-none"
            >
              <option value="featured">Featured</option>
              <option value="title_asc">Title A–Z</option>
              <option value="title_desc">Title Z–A</option>
              <option value="duration_asc">Shortest First</option>
              <option value="newest">Recently Updated</option>
            </select>
            <button
              type="button"
              onClick={() => setOfflineOnly((v) => !v)}
              className={`px-3.5 py-2 rounded-full border text-xs font-medium transition-colors whitespace-nowrap ${
                offlineOnly
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'border-border-subtle bg-transparent text-text-secondary hover:border-accent-gold'
              }`}
            >
              {dict.library.offlineOnly} ({offlineSlugs.size})
            </button>
          </div>
        </div>

        {/* Underline Category Tabs */}
        <div className="flex items-center gap-5 sm:gap-6 overflow-x-auto no-scrollbar border-b border-border-subtle pb-0 -mx-4 px-4 sm:mx-0 sm:px-0">
          {CATEGORIES.map((c) => {
            const active = category === c.key;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => resetToFirstPage(() => setCategory(c.key))}
                className={`relative pb-3 pt-1 min-h-[44px] inline-flex items-center text-xs tracking-[0.04em] whitespace-nowrap transition-colors shrink-0 ${
                  active ? 'text-text-primary font-semibold' : 'text-text-muted hover:text-text-primary'
                }`}
              >
                {c.label}
                {active && (
                  <span aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[2px] bg-accent-primary" />
                )}
              </button>
            );
          })}
        </div>

        {/* Quiet Deity Filter Line */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="uppercase tracking-[0.18em] text-text-muted mr-1">Deity:</span>
          {DEITIES.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => resetToFirstPage(() => setDeity(d))}
              className={`px-2.5 py-1 rounded-full border transition-colors ${
                deity === d
                  ? 'border-accent-gold bg-accent-gold/15 text-text-primary font-medium'
                  : 'border-transparent text-text-secondary hover:text-text-primary hover:border-border-subtle'
              }`}
            >
              {d === 'All' ? 'All' : d}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p role="alert" className="border-l-2 border-red-700 pl-3 py-1 text-xs text-red-700">
          {error}
        </p>
      )}

      {/* 2-Column Editorial Book-Plate Index (Zero Boxed Card Grid) */}
      {loading ? (
        <div className="divide-y divide-border-subtle border-y border-border-subtle">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 py-6 animate-pulse bg-bg-surface/30" />
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="border-y border-border-subtle py-16 text-center space-y-2">
          <BookOpen className="w-7 h-7 mx-auto text-text-muted" />
          <p className="font-display text-2xl text-text-primary">No matching scriptures found</p>
          <p className="text-xs text-text-muted">Try clearing your search or selecting another category or deity.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 border-t border-border-subtle">
          {visibleItems.map((item, idx) => (
            <Link
              key={item.slug}
              href={`/reader/${item.slug}`}
              className="group border-b border-border-subtle py-6 flex flex-col gap-2 hover:bg-bg-surface/35 px-2 -mx-2 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-accent-gold">
                    {String((page - 1) * pageSize + idx + 1).padStart(2, '0')}
                  </span>
                  <span className="uppercase tracking-[0.18em] text-accent-sandalwood">
                    {item.category.replace('_', ' ')}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                  {offlineSlugs.has(item.slug) ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  )}
                  {offlineSlugs.has(item.slug) ? 'Offline Ready' : 'Verified'}
                </span>
              </div>

              <h2 className="font-display text-2xl sm:text-[1.7rem] font-semibold text-text-primary group-hover:text-accent-primary transition-colors leading-snug">
                {item.title}
              </h2>
              {item.subtitle && (
                <p className="text-xs text-text-secondary line-clamp-1">{item.subtitle}</p>
              )}
              {item.summary && (
                <p className="text-xs text-text-muted line-clamp-2 font-serif leading-relaxed">
                  {item.summary}
                </p>
              )}

              <div className="mt-auto pt-2 flex items-center justify-between text-[11px] text-text-muted">
                <span>
                  {item.deity || 'Universal'} • {item.original_language} • {item.verse_count} verse
                  {item.verse_count === 1 ? '' : 's'}
                </span>
                <span className="text-accent-primary font-medium tabular-nums">
                  {item.duration_minutes} min →
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {!offlineOnly && (
        <PaginationBar
          page={page}
          pageSize={pageSize}
          total={total}
          totalPages={totalPages}
          loading={loading}
          storageKey="nd_library_ps"
          onPageChange={setPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setPage(1);
          }}
        />
      )}
    </div>
  );
}
