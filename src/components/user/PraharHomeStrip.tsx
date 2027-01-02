'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, CircleDot, Flame, Sparkles } from 'lucide-react';
import { idbGetAll } from '@/lib/offline/idb';
import { useLanguage } from '@/components/i18n/LanguageContext';

const WEEKDAY_PRAYERS: Record<number, { deity: string; slug: string; title: string }> = {
  0: { deity: 'Surya Dev', slug: 'gayatri-mantra', title: 'Gayatri Mantra' },
  1: { deity: 'Lord Shiva', slug: 'lingashtakam', title: 'Lingashtakam' },
  2: { deity: 'Lord Hanuman', slug: 'hanuman-chalisa', title: 'Hanuman Chalisa' },
  3: { deity: 'Lord Ganesha', slug: 'ganesh-stotram', title: 'Ganesh Stotram' },
  4: { deity: 'Shri Vishnu / Guru', slug: 'bhagavad-gita-chapter-12', title: 'Bhagavad Gita Ch. 12' },
  5: { deity: 'Mata Lakshmi', slug: 'shri-suktam', title: 'Shri Suktam' },
  6: { deity: 'Hanuman / Shani', slug: 'hanuman-chalisa', title: 'Hanuman Chalisa' },
};

export default function PraharHomeStrip() {
  const { dict } = useLanguage();
  const [greeting, setGreeting] = useState({ sanskrit: 'शुभ प्रभात', label: dict.home.praharMorning });
  const [weekdayRec, setWeekdayRec] = useState(WEEKDAY_PRAYERS[2]!);
  const [lastRead, setLastRead] = useState<{ scriptureSlug: string; title: string } | null>(null);
  const [todayMalas, setTodayMalas] = useState(0);
  const [savedCity, setSavedCity] = useState<string | null>(null);
  const [routineCount, setRoutineCount] = useState(0);

  useEffect(() => {
    const now = new Date();
    const h = now.getHours();
    const g =
      h >= 4 && h < 6
        ? { sanskrit: 'ब्रह्म मुहूर्त', label: dict.home.praharDawn }
        : h >= 6 && h < 12
          ? { sanskrit: 'शुभ प्रभात', label: dict.home.praharMorning }
          : h >= 12 && h < 17
            ? { sanskrit: 'शुभ दोपहर', label: dict.home.praharMidday }
            : h >= 17 && h < 21
              ? { sanskrit: 'शुभ संध्या', label: dict.home.praharEvening }
              : { sanskrit: 'शुभ रात्रि', label: dict.home.praharNight };
    setGreeting(g);
    setWeekdayRec(WEEKDAY_PRAYERS[now.getDay()] ?? WEEKDAY_PRAYERS[2]!);

    try {
      const c = localStorage.getItem('nd_city');
      if (c) setSavedCity(c);
    } catch {
      // ignore
    }

    const today = now.toISOString().slice(0, 10);
    Promise.all([
      idbGetAll<{ scriptureSlug: string; title: string; lastReadAt: string }>('reading_history'),
      idbGetAll<{ clientSessionId: string; completedMalas: number }>('japamala_sessions'),
      idbGetAll<{ id: string }>('routines'),
    ])
      .then(([hist, malas, rts]) => {
        if (hist.length > 0) {
          const sorted = [...hist].sort((a, b) => (b.lastReadAt || '').localeCompare(a.lastReadAt || ''));
          setLastRead(sorted[0] ?? null);
        }
        const todayRec = malas.find((m) => m.clientSessionId === `mala_${today}`);
        setTodayMalas(todayRec?.completedMalas ?? 0);
        setRoutineCount(rts.length);
      })
      .catch(() => undefined);
  }, [
    dict.home.praharDawn,
    dict.home.praharMorning,
    dict.home.praharMidday,
    dict.home.praharEvening,
    dict.home.praharNight,
  ]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="uppercase tracking-[0.22em] text-accent-sandalwood font-medium">
          {greeting.sanskrit} • {greeting.label}
        </p>
        {savedCity && (
          <Link href="/panchang" className="text-text-muted hover:text-accent-primary transition-colors">
            {dict.home.savedCity}: {savedCity} →
          </Link>
        )}
      </div>

      {/* Card-Free Inline Sadhana Status Bar */}
      <div className="border-y border-border-subtle/80 py-2 flex items-center gap-x-4 gap-y-1.5 overflow-x-auto no-scrollbar sm:flex-wrap text-xs">
        <Link
          href={lastRead ? `/reader/${lastRead.scriptureSlug}` : `/reader/${weekdayRec.slug}`}
          className="inline-flex items-center gap-2 text-text-secondary hover:text-accent-primary transition-colors whitespace-nowrap min-h-[36px] shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5 text-accent-primary shrink-0" />
          <span className="truncate">
            <span className="text-text-muted">{lastRead ? dict.home.resumeReading : weekdayRec.deity}:</span>{' '}
            <strong className="font-medium text-text-primary">
              {lastRead ? lastRead.title : weekdayRec.title}
            </strong>
          </span>
        </Link>

        <span aria-hidden="true" className="hidden sm:inline text-border-strong">•</span>

        <Link
          href="/japamala"
          className="inline-flex items-center gap-2 text-text-secondary hover:text-accent-primary transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
        >
          <CircleDot className="w-3.5 h-3.5 text-accent-saffron shrink-0" />
          <span>
            <strong className="font-medium text-text-primary tabular-nums">{todayMalas}</strong>{' '}
            {dict.home.malasCompleted}
          </span>
        </Link>

        <span aria-hidden="true" className="hidden sm:inline text-border-strong">•</span>

        <Link
          href="/nitya"
          className="inline-flex items-center gap-2 text-text-secondary hover:text-accent-primary transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
        >
          {routineCount > 0 ? (
            <Flame className="w-3.5 h-3.5 text-accent-gold shrink-0" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-accent-gold shrink-0" />
          )}
          <span className="font-medium text-text-primary">
            {routineCount > 0 ? `${routineCount} ${dict.home.savedRoutines}` : dict.home.startRoutine}
          </span>
        </Link>
      </div>
    </div>
  );
}
