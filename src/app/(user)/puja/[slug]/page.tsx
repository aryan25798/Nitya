'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronLeft, ChevronRight, CheckSquare, Flame, Square, X } from 'lucide-react';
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
      .then((l) => { lock = l; })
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

  if (!puja) return <div className="py-12 text-center text-text-muted">Loading Puja guide…</div>;

  const activeStep = puja.steps[stepIdx];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link href="/puja" className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary">
        <ArrowLeft className="w-3.5 h-3.5" /> All Puja Guides
      </Link>

      <header className="rounded-2xl border border-border-subtle bg-bg-elevated p-6 sm:p-8 space-y-4">
        <span className="text-xs uppercase tracking-[0.18em] text-accent-sandalwood">
          {puja.deity} • {puja.duration_minutes} min • {puja.difficulty}
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">{puja.title}</h1>
        <p className="font-serif text-sm text-text-secondary">{puja.overview}</p>
        <p className="text-xs text-text-muted"><strong>Preparation:</strong> {puja.preparation}</p>

        {/* Optional Sankalpa Personalization */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
          <input
            type="text"
            aria-label="Your name for Sankalpa"
            placeholder="Your Name (optional)"
            value={devoteeName}
            onChange={(e) => setDevoteeName(e.target.value)}
            className="px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-xs"
          />
          <input
            type="text"
            aria-label="City for Sankalpa"
            placeholder="City (optional)"
            value={sankalpaCity}
            onChange={(e) => setSankalpaCity(e.target.value)}
            className="px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-xs"
          />
          <input
            type="text"
            aria-label="Sankalpa intention"
            placeholder="Intention (e.g. family peace)"
            value={sankalpaWish}
            onChange={(e) => setSankalpaWish(e.target.value)}
            className="px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-xs"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setStepIdx(0);
            setPlayerActive(true);
            playTempleBell();
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-accent-primary text-parchment text-sm font-medium"
        >
          <Flame className="w-4 h-4" /> Start Guided Puja Mode
        </button>
      </header>

      {/* Persisted Samagri Checklist */}
      <section className="rounded-xl border border-border-subtle bg-bg-surface p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold">Samagri Checklist</h2>
          <span className="text-xs text-text-muted">Saved automatically</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(puja.samagri || []).map((item) => {
            const k = `samagri:${item}`;
            const on = checked.has(k);
            return (
              <button
                key={item}
                type="button"
                onClick={() => toggle(k)}
                className="flex items-center gap-2 text-left text-xs p-2.5 rounded-lg bg-bg-elevated border border-border-subtle"
              >
                {on ? <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" /> : <Square className="w-4 h-4 text-text-muted shrink-0" />}
                <span className={on ? 'line-through text-text-muted' : 'text-text-primary'}>{item}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Ritual Steps Overview */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold">Step-by-Step Vidhi</h2>
        {puja.steps.map((st) => (
          <article key={st.step_number} className="rounded-xl border border-border-subtle bg-bg-elevated p-5 space-y-3">
            <div className="flex items-center justify-between text-xs text-accent-sandalwood">
              <span>Step {st.step_number}</span>
              <span>~{st.duration_minutes} min</span>
            </div>
            <h3 className="font-display text-xl font-semibold">{st.title}</h3>
            <p className="text-sm text-text-secondary font-serif">{st.instruction}</p>
            {st.mantra_text && (
              <div className="rounded-lg bg-bg-surface border border-border-subtle p-4 space-y-1.5">
                <p className="devanagari-text text-lg text-text-primary">{st.mantra_text}</p>
                {st.mantra_transliteration && <p className="text-xs italic text-text-secondary">{st.mantra_transliteration}</p>}
                {st.mantra_meaning && <p className="text-xs text-text-muted">{st.mantra_meaning}</p>}
              </div>
            )}
          </article>
        ))}
      </section>

      {puja.regional_variations && (
        <div className="rounded-xl border border-border-subtle bg-bg-surface p-4 text-xs text-text-secondary">
          <strong className="text-text-primary">Regional Variations:</strong> {puja.regional_variations}
        </div>
      )}

      {/* Full-Screen Guided Puja Player Overlay (At-Home Purohit Mode) */}
      {playerActive && activeStep && (
        <div className="fixed inset-0 z-50 bg-bg-page flex flex-col p-6 overflow-y-auto">
          <div className="max-w-2xl w-full mx-auto flex-1 flex flex-col gap-6">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-widest text-accent-sandalwood">
                {puja.title} • Step {stepIdx + 1} of {puja.steps.length}
              </span>
              <button
                type="button"
                aria-label="Exit Guided Puja Mode"
                onClick={() => setPlayerActive(false)}
                className="p-2 rounded-full border border-border-subtle bg-bg-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="h-2 rounded-full bg-bg-surface overflow-hidden">
              <div
                className="h-full bg-accent-saffron transition-all"
                style={{ width: `${Math.round(((stepIdx + 1) / puja.steps.length) * 100)}%` }}
              />
            </div>

            <div className="flex-1 flex flex-col justify-center space-y-5">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-text-primary">{activeStep.title}</h2>
              <p className="font-serif text-lg text-text-secondary leading-relaxed">{activeStep.instruction}</p>

              {(devoteeName || sankalpaCity || sankalpaWish) && stepIdx === 0 && (
                <div className="rounded-xl border border-accent-gold/40 bg-bg-surface p-4 text-sm text-text-primary">
                  <strong>Personal Sankalpa:</strong> I{devoteeName ? `, ${devoteeName},` : ''}{' '}
                  {sankalpaCity ? `residing in ${sankalpaCity},` : ''} humbly offer this {puja.title}{' '}
                  {sankalpaWish ? `for ${sankalpaWish}.` : 'with devotion and gratitude.'}
                </div>
              )}

              {activeStep.mantra_text && (
                <div className="rounded-2xl border border-border-subtle bg-bg-elevated p-6 space-y-2 text-center">
                  <p className="devanagari-text text-2xl sm:text-3xl text-text-primary">{activeStep.mantra_text}</p>
                  {activeStep.mantra_transliteration && (
                    <p className="font-serif italic text-sm text-text-secondary">{activeStep.mantra_transliteration}</p>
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
                className="inline-flex items-center gap-1.5 px-5 py-3 rounded-full border border-border-subtle bg-bg-surface text-sm disabled:opacity-40"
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
                  Complete Puja 🙏
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
