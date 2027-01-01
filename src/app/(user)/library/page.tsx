'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Search, ShieldCheck } from 'lucide-react';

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

export default function SacredLibraryPage() {
  const [items, setItems] = useState<ScriptureItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState('all');

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (category !== 'all') params.set('category', category);
        if (language !== 'all') params.set('language', language);
        if (search.trim()) params.set('q', search.trim());
        const res = await fetch(`/api/scriptures?${params.toString()}`, { signal: controller.signal });
        if (!res.ok) throw new Error('Failed to load library');
        const data = await res.json();
        setItems(data.items ?? []);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setItems([]);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [category, search, language]);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">Sacred Library</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">Verified Scriptures & Prayers</h1>
        <p className="text-sm text-text-secondary max-w-2xl">
          Every text includes scholarly attribution, original script, IAST transliteration, word-by-word meanings, and offline save support.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, deity, or verse theme..."
            aria-label="Search scriptures"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border-subtle bg-bg-elevated text-sm text-text-primary placeholder:text-text-muted"
          />
        </div>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          aria-label="Filter by original language"
          className="px-4 py-2.5 rounded-xl border border-border-subtle bg-bg-elevated text-sm text-text-primary"
        >
          <option value="all">All Languages</option>
          <option value="Sanskrit">Sanskrit</option>
          <option value="Hindi">Hindi</option>
          <option value="Awadhi">Awadhi</option>
        </select>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setCategory(c.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
              category === c.key
                ? 'bg-accent-primary text-parchment border-accent-primary'
                : 'border-border-subtle bg-bg-elevated text-text-secondary hover:border-accent-gold'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-44 rounded-xl border border-border-subtle bg-bg-surface animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-border-subtle bg-bg-surface p-10 text-center space-y-2">
          <BookOpen className="w-8 h-8 mx-auto text-text-muted" />
          <p className="font-display text-xl">No matching scriptures found</p>
          <p className="text-xs text-text-muted">Try clearing your search or selecting another category.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <Link
              key={item.slug}
              href={`/reader/${item.slug}`}
              className="rounded-xl border border-border-subtle bg-bg-elevated p-5 hover:border-accent-gold transition flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--badge-bg)] text-[var(--badge-text)] font-medium">
                  {item.category.replace('_', ' ')}
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 text-[11px]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified
                </span>
              </div>
              <h2 className="font-display text-xl font-semibold text-text-primary">{item.title}</h2>
              {item.subtitle && <p className="text-xs text-text-secondary line-clamp-1">{item.subtitle}</p>}
              {item.summary && <p className="text-xs text-text-muted line-clamp-2 font-serif">{item.summary}</p>}
              <div className="mt-auto pt-2 border-t border-border-subtle/60 flex items-center justify-between text-[11px] text-text-muted">
                <span>{item.deity || 'Universal'} • {item.original_language} • {item.verse_count} verse{item.verse_count === 1 ? '' : 's'}</span>
                <span className="text-accent-primary font-medium">{item.duration_minutes} min →</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
