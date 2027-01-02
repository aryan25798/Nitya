'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  Flame,
  Square,
  X,
} from 'lucide-react';
import { playTempleBell } from '@/lib/audio/chimes';
import { useCompanionPageContext } from '@/components/user/CompanionContext';

interface PujaDetail {
  slug: string;
  title: string;
  deity: string;
  duration_minutes: number;
  difficulty: string;
  overview: string;
  preparation: string;
  samagri: string[];
  regional_variations: string | null;
  completion_checklist: string[];
  source_info: string;
  steps: Array<{
    step_number: number;
    title: string;
    instruction: string;
    mantra_text: string | null;
    mantra_transliteration: string | null;
    mantra_meaning: string | null;
    duration_minutes: number;
  }>;
}

export default function PujaDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [puja, setPuja] = useState<PujaDetail | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [playerActive, setPlayerActive] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [devoteeName, setDevoteeName] = useState('');
  const [sankalpaCity, setSankalpaCity] = useState('');
  const [sankalpaWish, setSankalpaWish] = useState('');

  useCompanionPageContext({
    page: 'puja',
    pujaSlug: slug,
    pujaTitle: puja?.title,
  });

  useEffect(() => {
    fetch(`/api/pujas/${slug}`)
      .then((r) => r.json())
      .then((d) => setPuja(d.puja ?? null))
      .catch(() => setPuja(null));
    try {
      const saved = localStorage.getItem(`nd_puja_samagri_${slug}`);
      if (saved) setChecked(new Set(JSON.parse(saved)));
      const city = localStorage.getItem('nd_city');
      if (city) setSankalpaCity(city);
    } catch {
      // ignore
    }
  }, [slug]);

  useEffect(() => {
    if (!playerActive || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    let lock: { release: () => Promise<void> } | null = null;
    (navigator as unknown as { wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> } })
      .wakeLock.request('screen')
      .then((l) => {
        lock = l;
      })
      .catch(() => undefined);
    return () => {
      lock?.release().catch(() => undefined);
    };
  }, [playerActive]);

  const toggle = (key: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      try {
        localStorage.setItem(`nd_puja_samagri_${slug}`, JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
  };

  if (!puja) return <div className="py-16 text-center text-text-muted font-serif">Loading Puja guide…</div>;

  const activeStep = puja.steps[stepIdx];
  const samagriList = puja.samagri || [];
  const gatheredCount = samagriList.filter((item) => checked.has(`samagri:${item}`)).length;

  return (
    <div className="space-y-10 pb-16">
      <Link
        href="/puja"
        className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> All Puja Guides
      </Link>

      {/* Open Editorial Title Header (Zero Boxed Card) */}
      <header className="border-b border-border-subtle pb-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="editorial-eyebrow">
              {puja.deity} • {puja.duration_minutes} min • {puja.difficulty}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-text-primary">
              {puja.title}
            </h1>
            <p className="font-serif text-base text-text-secondary leading-relaxed">
              {puja.overview}
            </p>
            <p className="text-xs text-text-muted">
              <strong className="text-text-primary">Preparation:</strong> {puja.preparation}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setStepIdx(0);
              setPlayerActive(true);
              playTempleBell();
            }}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-accent-primary hover:bg-accent-primary-hover text-parchment text-sm font-medium shrink-0 transition-colors"
          >
            <Flame className="w-4 h-4" /> Start Guided Puja Mode
          </button>
        </div>

        {/* Underline Personal Sankalpa Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5 max-w-2xl pt-2">
          <input
            type="text"
            aria-label="Your name for Sankalpa"
            placeholder="Your Name (optional)"
            value={devoteeName}
            onChange={(e) => setDevoteeName(e.target.value)}
            className="min-h-[44px] py-2 bg-transparent border-b border-border-strong focus:border-accent-primary text-base sm:text-xs focus:outline-none"
          />
          <input
            type="text"
            aria-label="City for Sankalpa"
            placeholder="City (optional)"
            value={sankalpaCity}
            onChange={(e) => setSankalpaCity(e.target.value)}
            className="min-h-[44px] py-2 bg-transparent border-b border-border-strong focus:border-accent-primary text-base sm:text-xs focus:outline-none"
          />
          <input
            type="text"
            aria-label="Sankalpa intention"
            placeholder="Intention (e.g. family peace)"
            value={sankalpaWish}
            onChange={(e) => setSankalpaWish(e.target.value)}
            className="min-h-[44px] py-2 bg-transparent border-b border-border-strong focus:border-accent-primary text-base sm:text-xs focus:outline-none"
          />
        </div>
      </header>

      {/* Asymmetric 2-Column Ritual Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left Sticky Samagri Ledger */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="flex items-baseline justify-between border-b border-border-subtle pb-2">
            <h2 className="editorial-eyebrow">Samagri Checklist</h2>
            <span className="font-mono text-[11px] text-accent-gold tabular-nums">
              {gatheredCount} / {samagriList.length}
            </span>
          </div>
          <div className="divide-y divide-border-subtle/70">
            {samagriList.map((item) => {
              const k = `samagri:${item}`;
              const on = checked.has(k);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggle(k)}
                  className="w-full flex items-center gap-3 text-left text-xs py-2.5 hover:text-accent-primary transition-colors"
                >
                  {on ? (
                    <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Square className="w-4 h-4 text-text-muted shrink-0" />
                  )}
                  <span className={on ? 'line-through text-text-muted' : 'text-text-primary'}>
                    {item}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Continuous Numbered Vidhi */}
        <section className="lg:col-span-8 space-y-4">
          <h2 className="editorial-eyebrow border-b border-border-subtle pb-2">
            Step-by-Step Vidhi
          </h2>
          <div className="divide-y divide-border-subtle">
            {puja.steps.map((st) => (
              <article key={st.step_number} className="py-7 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-xs text-accent-gold">
                      {String(st.step_number).padStart(2, '0')}
                    </span>
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold text-text-primary">
                      {st.title}
                    </h3>
                  </div>
                  <span className="text-xs font-mono text-text-muted shrink-0 tabular-nums">
                    ~{st.duration_minutes}m
                  </span>
                </div>
                <p className="text-sm sm:text-base text-text-secondary font-serif leading-relaxed pl-0 sm:pl-7">
                  {st.instruction}
                </p>
                {st.mantra_text && (
                  <div className="ml-0 sm:ml-7 border-l-2 border-accent-gold pl-4 sm:pl-5 py-2 space-y-1.5 bg-bg-surface/40">
                    <p className="devanagari-text text-xl text-text-primary">{st.mantra_text}</p>
                    {st.mantra_transliteration && (
                      <p className="text-xs italic font-serif text-text-secondary">
                        {st.mantra_transliteration}
                      </p>
                    )}
                    {st.mantra_meaning && (
                      <p className="text-xs text-text-muted">{st.mantra_meaning}</p>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>

          {puja.regional_variations && (
            <p className="border-t border-border-subtle pt-5 text-xs text-text-secondary leading-relaxed">
              <strong className="text-text-primary">Regional Variations:</strong>{' '}
              {puja.regional_variations}
            </p>
          )}
        </section>
      </div>

      {/* Full-Screen Guided Puja Player Overlay */}
      {playerActive && activeStep && (
        <div className="fixed inset-0 z-50 bg-bg-page flex flex-col p-6 overflow-y-auto">
          <div className="max-w-2xl w-full mx-auto flex-1 flex flex-col gap-6">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">
                {puja.title} • Step {stepIdx + 1} of {puja.steps.length}
              </span>
              <button
                type="button"
                aria-label="Exit Guided Puja Mode"
                onClick={() => setPlayerActive(false)}
                className="p-2 rounded-full border border-border-subtle"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="h-[3px] bg-border-subtle overflow-hidden">
              <div
                className="h-full bg-accent-saffron transition-all"
                style={{ width: `${Math.round(((stepIdx + 1) / puja.steps.length) * 100)}%` }}
              />
            </div>

            <div className="flex-1 flex flex-col justify-center space-y-6">
              <h2 className="font-display text-4xl sm:text-5xl font-semibold text-text-primary">
                {activeStep.title}
              </h2>
              <p className="font-serif text-lg text-text-secondary leading-relaxed">
                {activeStep.instruction}
              </p>

              {(devoteeName || sankalpaCity || sankalpaWish) && stepIdx === 0 && (
                <div className="border-l-2 border-accent-gold pl-4 py-2 text-sm text-text-primary">
                  <strong>Personal Sankalpa:</strong> I{devoteeName ? `, ${devoteeName},` : ''}{' '}
                  {sankalpaCity ? `residing in ${sankalpaCity},` : ''} humbly offer this {puja.title}{' '}
                  {sankalpaWish ? `for ${sankalpaWish}.` : 'with devotion and gratitude.'}
                </div>
              )}

              {activeStep.mantra_text && (
                <div className="border-y border-border-subtle py-8 space-y-2 text-center">
                  <p className="devanagari-text text-2xl sm:text-3xl text-text-primary">
                    {activeStep.mantra_text}
                  </p>
                  {activeStep.mantra_transliteration && (
                    <p className="font-serif italic text-sm text-text-secondary">
                      {activeStep.mantra_transliteration}
                    </p>
                  )}
                  {activeStep.mantra_meaning && (
                    <p className="text-xs text-text-muted">{activeStep.mantra_meaning}</p>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-4 border-t border-border-subtle">
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-5 py-3 rounded-full border border-border-strong text-sm disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
              {stepIdx < puja.steps.length - 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    playTempleBell();
                    setStepIdx((i) => i + 1);
                  }}
                  className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full bg-accent-primary text-parchment text-sm font-medium"
                >
                  Next Step <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playTempleBell();
                    setPlayerActive(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full bg-emerald-700 text-white text-sm font-medium"
                >
                  <CheckCircle2 className="w-4 h-4" /> Complete Puja
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
