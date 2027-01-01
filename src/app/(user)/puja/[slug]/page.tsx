'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckSquare, Square } from 'lucide-react';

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

  useEffect(() => {
    fetch(`/api/pujas/${slug}`)
      .then((r) => r.json())
      .then((d) => setPuja(d.puja ?? null))
      .catch(() => setPuja(null));
  }, [slug]);

  const toggle = (key: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  if (!puja) return <div className="py-12 text-center text-text-muted">Loading Puja guide…</div>;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link href="/puja" className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary">
        <ArrowLeft className="w-3.5 h-3.5" /> All Puja Guides
      </Link>

      <header className="rounded-2xl border border-border-subtle bg-bg-elevated p-6 sm:p-8 space-y-3">
        <span className="text-xs uppercase tracking-[0.18em] text-accent-sandalwood">
          {puja.deity} • {puja.duration_minutes} min • {puja.difficulty}
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">{puja.title}</h1>
        <p className="font-serif text-sm text-text-secondary">{puja.overview}</p>
        <p className="text-xs text-text-muted"><strong>Preparation:</strong> {puja.preparation}</p>
      </header>

      {/* Samagri Checklist */}
      <section className="rounded-xl border border-border-subtle bg-bg-surface p-5 space-y-3">
        <h2 className="font-display text-2xl font-semibold">Samagri Checklist</h2>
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

      {/* Ritual Steps */}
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
    </div>
  );
}
