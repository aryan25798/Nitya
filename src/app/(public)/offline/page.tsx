'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, CircleDot, Flame, RefreshCw, WifiOff } from 'lucide-react';
import { idbGetAll } from '@/lib/offline/idb';

interface CachedScripture {
  slug: string;
  title: string;
  category?: string;
  verses?: Array<{ verse_number: number; original_text: string }>;
}

interface CachedNityaEntry {
  id: string;
  title: string;
  original_text?: string | null;
  meaning?: string | null;
}

interface CachedSankalpa {
  id: string;
  title: string;
  targetDays: number;
  completedDates?: string[];
}

export default function OfflineSanctuaryPage() {
  const [scriptures, setScriptures] = useState<CachedScripture[]>([]);
  const [entries, setEntries] = useState<CachedNityaEntry[]>([]);
  const [sankalpas, setSankalpas] = useState<CachedSankalpa[]>([]);
  const [activeScripture, setActiveScripture] = useState<CachedScripture | null>(null);
  const [todayMalas, setTodayMalas] = useState(0);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    Promise.all([
      idbGetAll<CachedScripture>('scriptures'),
      idbGetAll<CachedNityaEntry>('nitya_entries'),
      idbGetAll<CachedSankalpa>('sankalpas'),
      idbGetAll<{ clientSessionId: string; completedMalas: number }>('japamala_sessions'),
    ])
      .then(([sc, ne, sk, jm]) => {
        setScriptures(sc);
        setEntries(ne);
        setSankalpas(sk);
        const rec = jm.find((m) => m.clientSessionId === `mala_${today}`);
        setTodayMalas(rec?.completedMalas ?? 0);
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 sm:py-12 space-y-8">
      <div className="border-b border-border-subtle pb-6 space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-maroon/12 text-accent-maroon text-xs font-medium">
          <WifiOff className="w-3.5 h-3.5" /> Offline Sanctuary Mode
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-text-primary">
          Your Saved Prayers Remain Available
        </h1>
        <p className="font-serif text-sm text-text-secondary leading-relaxed">
          You appear to be offline. NityaDham keeps your locally saved scriptures, Personal Nitya entries, Sankalpas, and today&apos;s Japamala count accessible right on this device.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-full bg-accent-primary text-parchment text-xs font-medium"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry Connection
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-full border border-border-strong text-xs font-medium text-text-primary"
          >
            Return Home
          </Link>
        </div>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-border-subtle pb-6 text-xs">
        <div className="space-y-1">
          <span className="editorial-eyebrow flex items-center gap-1.5">
            <BookOpen className="w-3 h-3" /> Saved Scriptures
          </span>
          <p className="font-display text-3xl font-semibold text-text-primary tabular-nums">{scriptures.length}</p>
        </div>
        <div className="space-y-1">
          <span className="editorial-eyebrow flex items-center gap-1.5">
            <CircleDot className="w-3 h-3" /> Today&apos;s Malas
          </span>
          <p className="font-display text-3xl font-semibold text-text-primary tabular-nums">{todayMalas}</p>
        </div>
        <div className="space-y-1">
          <span className="editorial-eyebrow flex items-center gap-1.5">
            <Flame className="w-3 h-3" /> Saved Sankalpas
          </span>
          <p className="font-display text-3xl font-semibold text-text-primary tabular-nums">{sankalpas.length}</p>
        </div>
      </section>

      {activeScripture && (
        <section className="bg-bg-surface/65 border border-border-subtle rounded-2xl p-5 sm:p-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-text-primary">{activeScripture.title}</h2>
            <button
              type="button"
              onClick={() => setActiveScripture(null)}
              className="text-xs text-accent-primary underline min-h-[36px]"
            >
              Close
            </button>
          </div>
          <div className="divide-y divide-border-subtle/70">
            {(activeScripture.verses ?? []).map((v) => (
              <p key={v.verse_number} className="py-4 devanagari-text text-lg text-text-primary whitespace-pre-line text-center">
                {v.original_text}
              </p>
            ))}
          </div>
        </section>
      )}

      {scriptures.length > 0 && (
        <section className="space-y-3">
          <h2 className="editorial-eyebrow">Offline Scripture Library</h2>
          <div className="divide-y divide-border-subtle border-y border-border-subtle">
            {scriptures.map((s) => (
              <button
                key={s.slug}
                type="button"
                onClick={() => setActiveScripture(s)}
                className="w-full py-4 text-left flex items-center justify-between gap-3 hover:text-accent-primary transition-colors min-h-[52px]"
              >
                <span className="font-display text-xl font-semibold">{s.title}</span>
                <span className="text-xs text-accent-primary">Read Offline →</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {entries.length > 0 && (
        <section className="space-y-3">
          <h2 className="editorial-eyebrow">Cached Personal Nitya Entries</h2>
          <div className="divide-y divide-border-subtle border-y border-border-subtle">
            {entries.map((e) => (
              <article key={e.id} className="py-4 space-y-1.5">
                <h3 className="font-display text-xl font-semibold text-text-primary">{e.title}</h3>
                {e.original_text && (
                  <p className="devanagari-text text-base text-text-primary whitespace-pre-line">{e.original_text}</p>
                )}
                {e.meaning && <p className="text-xs text-text-secondary font-serif">{e.meaning}</p>}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
