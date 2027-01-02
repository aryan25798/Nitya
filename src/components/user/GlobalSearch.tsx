'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Calendar, Flame, Loader2, Search, Sparkles, X } from 'lucide-react';
import { useLanguage } from '@/components/i18n/LanguageContext';

interface SearchResults {
  scriptures: Array<{ slug: string; title: string; category: string; deity: string | null; duration_minutes: number }>;
  verses: Array<{ scripture_slug: string; scripture_title: string; verse_number: number; section_title: string | null; snippet: string }>;
  nityaEntries: Array<{ id: string; title: string; content_type: string; verification_status: string; scripture_slug: string | null }>;
  festivals: Array<{ slug: string; name: string; festival_date: string; category: string; tithi_name: string | null }>;
  pujas: Array<{ slug: string; title: string; deity: string; duration_minutes: number }>;
}

const EMPTY_RESULTS: SearchResults = {
  scriptures: [],
  verses: [],
  nityaEntries: [],
  festivals: [],
  pujas: [],
};

export default function GlobalSearch() {
  const { dict } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults>(EMPTY_RESULTS);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(EMPTY_RESULTS);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}&limit=6`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Search request failed');
        const data = await res.json();
        setResults({
          scriptures: data.scriptures ?? [],
          verses: data.verses ?? [],
          nityaEntries: data.nityaEntries ?? [],
          festivals: data.festivals ?? [],
          pujas: data.pujas ?? [],
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('Could not complete search right now.');
        }
      } finally {
        setLoading(false);
      }
    }, 260);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  const totalMatches =
    results.scriptures.length +
    results.verses.length +
    results.nityaEntries.length +
    results.festivals.length +
    results.pujas.length;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={dict.search.globalTitle}
        title={`${dict.search.globalTitle} (Ctrl+K)`}
        className="w-11 h-11 sm:w-9 sm:h-9 rounded-full border border-border-subtle flex items-center justify-center text-text-secondary hover:border-accent-gold hover:text-text-primary transition-colors shrink-0"
      >
        <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-start justify-center sm:pt-[10vh] sm:p-4 bg-black/50 backdrop-blur-[2px]"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={dict.search.globalTitle}
            onClick={(e) => e.stopPropagation()}
            className="w-full h-[100dvh] sm:h-auto sm:max-w-xl sm:max-h-[76vh] bg-bg-elevated sm:border sm:border-border-strong sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col safe-top safe-bottom"
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border-subtle shrink-0">
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin text-accent-gold shrink-0" />
              ) : (
                <Search className="w-4 h-4 text-text-muted shrink-0" />
              )}
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={dict.search.globalPlaceholder}
                className="flex-1 min-w-0 min-h-[40px] bg-transparent text-base sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={dict.search.clear}
                  className="text-text-muted hover:text-text-primary min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close search"
                className="text-[11px] font-mono px-3 min-h-[40px] sm:min-h-0 sm:px-2 sm:py-0.5 border border-border-subtle rounded-full sm:rounded text-text-muted hover:text-text-primary shrink-0"
              >
                <span className="sm:hidden">Close</span>
                <span className="hidden sm:inline">ESC</span>
              </button>
            </div>

            <div className="overflow-y-auto divide-y divide-border-subtle/70">
              {error && <p className="p-4 text-xs text-red-700">{error}</p>}

              {!query.trim() ? (
                <div className="p-6 text-center space-y-1">
                  <p className="text-xs text-text-secondary font-serif">{dict.search.globalPlaceholder}</p>
                  <p className="text-[10px] font-mono text-text-muted">{dict.search.shortcutHint}</p>
                </div>
              ) : !loading && totalMatches === 0 ? (
                <div className="p-8 text-center text-xs text-text-muted">{dict.search.noResults}</div>
              ) : (
                <>
                  {results.verses.length > 0 && (
                    <div className="p-3 space-y-1">
                      <p className="px-2 text-[10px] uppercase tracking-[0.2em] text-accent-sandalwood font-medium flex items-center gap-1.5">
                        <BookOpen className="w-3 h-3" /> Verses &amp; Shlokas
                      </p>
                      {results.verses.map((v) => (
                        <Link
                          key={`${v.scripture_slug}-${v.verse_number}`}
                          href={`/reader/${v.scripture_slug}#verse-${v.verse_number}`}
                          onClick={() => setOpen(false)}
                          className="block px-2 py-2.5 min-h-[44px] rounded-lg hover:bg-bg-surface text-xs transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-text-primary truncate">
                              {v.scripture_title} • {v.section_title || `Verse ${v.verse_number}`}
                            </span>
                            <span className="text-[10px] font-mono text-accent-gold shrink-0">
                              #{v.verse_number}
                            </span>
                          </div>
                          <p className="text-[11px] text-text-muted truncate mt-0.5">{v.snippet}</p>
                        </Link>
                      ))}
                    </div>
                  )}

                  {results.scriptures.length > 0 && (
                    <div className="p-3 space-y-1">
                      <p className="px-2 text-[10px] uppercase tracking-[0.2em] text-accent-sandalwood font-medium flex items-center gap-1.5">
                        <BookOpen className="w-3 h-3" /> {dict.search.scripturesGroup}
                      </p>
                      {results.scriptures.map((s) => (
                        <Link
                          key={s.slug}
                          href={`/reader/${s.slug}`}
                          onClick={() => setOpen(false)}
                          className="flex items-center justify-between gap-2 px-2 py-2 rounded-lg hover:bg-bg-surface text-xs transition-colors"
                        >
                          <span className="font-medium text-text-primary truncate">{s.title}</span>
                          <span className="text-[10px] text-text-muted shrink-0 capitalize">
                            {s.category.replace('_', ' ')} • {s.duration_minutes}m
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {results.nityaEntries.length > 0 && (
                    <div className="p-3 space-y-1">
                      <p className="px-2 text-[10px] uppercase tracking-[0.2em] text-accent-gold font-medium flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3" /> {dict.search.nityaGroup}
                      </p>
                      {results.nityaEntries.map((e) => (
                        <Link
                          key={e.id}
                          href={e.scripture_slug ? `/reader/${e.scripture_slug}` : '/nitya'}
                          onClick={() => setOpen(false)}
                          className="flex items-center justify-between gap-2 px-2 py-2 rounded-lg hover:bg-bg-surface text-xs transition-colors"
                        >
                          <span className="font-medium text-text-primary truncate">{e.title}</span>
                          <span className="text-[10px] text-text-muted shrink-0 capitalize">
                            {e.content_type}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {results.festivals.length > 0 && (
                    <div className="p-3 space-y-1">
                      <p className="px-2 text-[10px] uppercase tracking-[0.2em] text-accent-sandalwood font-medium flex items-center gap-1.5">
                        <Calendar className="w-3 h-3" /> {dict.search.festivalsGroup}
                      </p>
                      {results.festivals.map((f) => (
                        <Link
                          key={f.slug}
                          href="/festivals"
                          onClick={() => setOpen(false)}
                          className="flex items-center justify-between gap-2 px-2 py-2 rounded-lg hover:bg-bg-surface text-xs transition-colors"
                        >
                          <span className="font-medium text-text-primary truncate">{f.name}</span>
                          <span className="text-[10px] font-mono text-text-muted shrink-0">{f.festival_date}</span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {results.pujas.length > 0 && (
                    <div className="p-3 space-y-1">
                      <p className="px-2 text-[10px] uppercase tracking-[0.2em] text-accent-sandalwood font-medium flex items-center gap-1.5">
                        <Flame className="w-3 h-3" /> {dict.search.pujasGroup}
                      </p>
                      {results.pujas.map((p) => (
                        <Link
                          key={p.slug}
                          href={`/puja/${p.slug}`}
                          onClick={() => setOpen(false)}
                          className="flex items-center justify-between gap-2 px-2 py-2 rounded-lg hover:bg-bg-surface text-xs transition-colors"
                        >
                          <span className="font-medium text-text-primary truncate">{p.title}</span>
                          <span className="text-[10px] text-text-muted shrink-0">
                            {p.deity} • {p.duration_minutes}m
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
