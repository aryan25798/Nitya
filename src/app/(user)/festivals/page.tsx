'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sparkles } from 'lucide-react';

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
  const [items, setItems] = useState<Festival[]>([]);
  const [category, setCategory] = useState('all');

  useEffect(() => {
    fetch(`/api/festivals?category=${category}`)
      .then((r) => r.json())
      .then((d) => setItems(d.items ?? []))
      .catch(() => setItems([]));
  }, [category]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">Sacred Calendar</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">Festivals, Ekadashi & Vrats</h1>
      </div>

      <div className="flex flex-wrap gap-2">
        {['all', 'festival', 'ekadashi', 'purnima', 'jayanti', 'pradosh'].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            className={`px-3.5 py-1.5 rounded-full text-xs capitalize border ${
              category === c
                ? 'bg-accent-primary text-parchment border-accent-primary'
                : 'border-border-subtle bg-bg-elevated text-text-secondary'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((f) => (
          <article key={f.id} className="rounded-xl border border-border-subtle bg-bg-elevated p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-accent-saffron">{f.festival_date}</span>
              <span className="uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--badge-bg)] text-[var(--badge-text)]">
                {f.category}
              </span>
            </div>
            <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent-gold" />
              {f.name}
            </h2>
            {f.tithi_name && <p className="text-xs text-text-muted">{f.tithi_name} • {f.deity}</p>}
            <p className="text-sm text-text-secondary font-serif">{f.description}</p>
            {f.observance_notes && <p className="text-xs text-text-muted italic">{f.observance_notes}</p>}
            {Array.isArray(f.recommended_scripture_slugs) && f.recommended_scripture_slugs.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {f.recommended_scripture_slugs.map((slug) => (
                  <Link
                    key={slug}
                    href={`/reader/${slug}`}
                    className="text-[11px] px-2.5 py-1 rounded-full border border-border-subtle bg-bg-surface hover:border-accent-gold capitalize"
                  >
                    {slug.replace(/-/g, ' ')} →
                  </Link>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
