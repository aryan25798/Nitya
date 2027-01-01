'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Download, Share2 } from 'lucide-react';
import { useCompanionPageContext } from '@/components/user/CompanionContext';

const THEMES = [
  { id: 'parchment', label: 'Warm Parchment', bg: '#FAF6F0', fg: '#1A1512', accent: '#C83E2B', border: '#B99A62' },
  { id: 'stone', label: 'Temple Stone', bg: '#1A1512', fg: '#F5EFE6', accent: '#D99B26', border: '#B99A62' },
  { id: 'sandhya', label: 'Saffron Sandhya', bg: '#3B1E14', fg: '#FAF6F0', accent: '#E86A17', border: '#D99B26' },
  { id: 'ivory', label: 'Ivory Sandalwood', bg: '#F5EFE6', fg: '#2C231C', accent: '#9A6B22', border: '#C8B69B' },
];

interface CatalogOption {
  slug: string;
  title: string;
}

interface VerseOption {
  verse_number: number;
  section_title: string | null;
  original_text: string;
  translations?: Record<string, { fullMeaning?: string }>;
}

function VerseCardsStudio() {
  useCompanionPageContext({ page: 'cards' });
  const searchParams = useSearchParams();
  const initialSlug = searchParams.get('slug') || '';
  const initialVerse = Number(searchParams.get('verse') || '1');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [catalog, setCatalog] = useState<CatalogOption[]>([]);
  const [selectedSlug, setSelectedSlug] = useState(initialSlug);
  const [verses, setVerses] = useState<VerseOption[]>([]);
  const [selectedVerseNum, setSelectedVerseNum] = useState(initialVerse);

  const [verseText, setVerseText] = useState('कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥');
  const [meaning, setMeaning] = useState('You have the right to action alone, never to its fruits.');
  const [attribution, setAttribution] = useState('Bhagavad Gita 2.47 • NityaDham Verified Archive');
  const [themeId, setThemeId] = useState('parchment');
  const [format, setFormat] = useState<'story' | 'square'>('story');
  const [fontsReady, setFontsReady] = useState(false);

  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0]!;
  const width = 1080;
  const height = format === 'story' ? 1920 : 1080;

  // Load web fonts for crisp Devanagari rendering
  useEffect(() => {
    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.ready.then(() => setFontsReady(true)).catch(() => setFontsReady(true));
    } else {
      setFontsReady(true);
    }
  }, []);

  // Load Sacred Library selector list
  useEffect(() => {
    fetch('/api/scriptures')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setCatalog((d.items ?? []).map((i: { slug: string; title: string }) => ({ slug: i.slug, title: i.title }))))
      .catch(() => undefined);
  }, []);

  // Load scripture verses when selectedSlug changes (including ?slug= from Reader!)
  useEffect(() => {
    if (!selectedSlug) return;
    fetch(`/api/scriptures/${encodeURIComponent(selectedSlug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.scripture) return;
        const sc = d.scripture as { title: string; source_name?: string; verses: VerseOption[] };
        setVerses(sc.verses ?? []);
        const target = sc.verses?.find((v) => v.verse_number === selectedVerseNum) ?? sc.verses?.[0];
        if (target) {
          setVerseText(target.original_text);
          setMeaning(target.translations?.en?.fullMeaning || target.translations?.hi?.fullMeaning || '');
          setAttribution(
            `${sc.title}${target.section_title ? ` (${target.section_title})` : ` v${target.verse_number}`} • ${sc.source_name || 'NityaDham Verified Archive'}`
          );
          setSelectedVerseNum(target.verse_number);
        }
      })
      .catch(() => undefined);
  }, [selectedSlug, selectedVerseNum]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 4;
    ctx.strokeRect(56, 56, width - 112, height - 112);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(74, 74, width - 148, height - 148);

    const serifFont = '"Noto Serif Devanagari", "Tiro Devanagari", Georgia, serif';

    ctx.fillStyle = theme.accent;
    ctx.font = `600 44px ${serifFont}`;
    ctx.textAlign = 'center';
    ctx.fillText('ॐ', width / 2, format === 'story' ? 240 : 155);

    ctx.fillStyle = theme.fg;
    ctx.font = `500 ${format === 'story' ? 52 : 42}px ${serifFont}`;
    const rawLines = verseText.split('\n');
    const wrappedVerse: string[] = [];
    for (const rl of rawLines) {
      if (ctx.measureText(rl).width <= width - 200) {
        wrappedVerse.push(rl.trim());
      } else {
        const ws = rl.split(' ');
        let cur = '';
        for (const w of ws) {
          const test = cur ? `${cur} ${w}` : w;
          if (ctx.measureText(test).width > width - 200 && cur) {
            wrappedVerse.push(cur);
            cur = w;
          } else {
            cur = test;
          }
        }
        if (cur) wrappedVerse.push(cur);
      }
    }

    let y = format === 'story' ? height / 2 - wrappedVerse.length * 46 - 40 : height / 2 - 120;
    for (const line of wrappedVerse) {
      ctx.fillText(line, width / 2, y, width - 200);
      y += format === 'story' ? 88 : 68;
    }

    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 120, y + 10);
    ctx.lineTo(width / 2 + 120, y + 10);
    ctx.stroke();

    ctx.fillStyle = theme.fg;
    ctx.font = `italic 400 ${format === 'story' ? 34 : 28}px Georgia, serif`;
    const words = meaning.split(' ');
    let cur = '';
    let my = y + 76;
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > width - 240 && cur) {
        ctx.fillText(cur, width / 2, my);
        cur = w;
        my += 50;
      } else {
        cur = test;
      }
    }
    if (cur) ctx.fillText(cur, width / 2, my);

    ctx.fillStyle = theme.accent;
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.fillText(attribution, width / 2, height - 130, width - 200);
  }, [verseText, meaning, attribution, theme, format, width, height, fontsReady]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `nityadham-verse-card-${format}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !navigator.share) {
      handleDownload();
      return;
    }
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], 'verse-card.png', { type: 'image/png' });
      try {
        await navigator.share({ files: [file], title: attribution, text: meaning });
      } catch {
        // cancelled
      }
    });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">Client-Side Studio</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">Shareable Verse Card Generator</h1>
        <p className="text-sm text-text-secondary">
          Pick any verified scripture verse or customize your own card for WhatsApp Status (1080×1920) or Square posts (1080×1080).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-border-subtle bg-bg-elevated p-5 space-y-4">
          {catalog.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="card-scripture" className="block text-xs text-text-muted mb-1">Load from Library</label>
                <select
                  id="card-scripture"
                  value={selectedSlug}
                  onChange={(e) => {
                    setSelectedSlug(e.target.value);
                    setSelectedVerseNum(1);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-xs"
                >
                  <option value="">Custom / Bhagavad Gita 2.47</option>
                  {catalog.map((c) => (
                    <option key={c.slug} value={c.slug}>{c.title}</option>
                  ))}
                </select>
              </div>
              {verses.length > 0 && (
                <div>
                  <label htmlFor="card-verse" className="block text-xs text-text-muted mb-1">Select Verse</label>
                  <select
                    id="card-verse"
                    value={selectedVerseNum}
                    onChange={(e) => setSelectedVerseNum(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-xs"
                  >
                    {verses.map((v) => (
                      <option key={v.verse_number} value={v.verse_number}>
                        {v.section_title || `Verse ${v.verse_number}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div>
            <label htmlFor="card-verse-text" className="block text-xs text-text-muted mb-1">Verse Text</label>
            <textarea
              id="card-verse-text"
              rows={3}
              value={verseText}
              onChange={(e) => setVerseText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-sm devanagari-text"
            />
          </div>
          <div>
            <label htmlFor="card-meaning" className="block text-xs text-text-muted mb-1">Meaning</label>
            <textarea
              id="card-meaning"
              rows={2}
              value={meaning}
              onChange={(e) => setMeaning(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-sm"
            />
          </div>
          <div>
            <label htmlFor="card-attrib" className="block text-xs text-text-muted mb-1">Attribution</label>
            <input
              id="card-attrib"
              type="text"
              value={attribution}
              onChange={(e) => setAttribution(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeId(t.id)}
                className={`px-3 py-1.5 rounded-full text-xs border ${
                  themeId === t.id ? 'border-accent-gold bg-accent-gold/20 font-medium' : 'border-border-subtle bg-bg-surface'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setFormat('story')}
              className={`px-3 py-1.5 rounded-lg text-xs border ${format === 'story' ? 'bg-stone text-parchment' : 'bg-bg-surface border-border-subtle'}`}
            >
              Story / Status (1080×1920)
            </button>
            <button
              type="button"
              onClick={() => setFormat('square')}
              className={`px-3 py-1.5 rounded-lg text-xs border ${format === 'square' ? 'bg-stone text-parchment' : 'bg-bg-surface border-border-subtle'}`}
            >
              Square (1080×1080)
            </button>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-accent-primary text-parchment text-sm font-medium"
            >
              <Download className="w-4 h-4" /> Download PNG
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-border-subtle bg-bg-surface text-sm"
            >
              <Share2 className="w-4 h-4" /> Share
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 flex items-center justify-center rounded-2xl border border-border-subtle bg-bg-surface p-4">
          <canvas
            ref={canvasRef}
            className={`max-w-full rounded-lg shadow-sanctuary border border-border-subtle ${
              format === 'story' ? 'max-h-[520px] w-auto' : 'max-h-[420px] w-auto'
            }`}
          />
        </div>
      </div>
    </div>
  );
}

export default function VerseCardsPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-text-muted">Opening Verse Card Studio…</div>}>
      <VerseCardsStudio />
    </Suspense>
  );
}
