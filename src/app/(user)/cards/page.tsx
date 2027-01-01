'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, Copy, Download, Share2 } from 'lucide-react';
import { useCompanionPageContext } from '@/components/user/CompanionContext';
import { useLanguage } from '@/components/i18n/LanguageContext';

interface CardEdition {
  id: string;
  label: string;
  note: string;
  bg: string;
  bgBottom?: string;
  fg: string;
  accent: string;
  border: string;
  muted: string;
  grain: string;
}

const EDITIONS: CardEdition[] = [
  {
    id: 'parchment',
    label: 'Handloom Parchment',
    note: 'Warm cotton • Vermilion ink',
    bg: '#F7F1E5',
    bgBottom: '#EFE6D5',
    fg: '#1D1713',
    accent: '#B53D29',
    border: '#B89352',
    muted: '#6E5C4A',
    grain: 'rgba(60, 40, 20, 0.032)',
  },
  {
    id: 'stone',
    label: 'Temple Stone & Gold Leaf',
    note: 'Obsidian • Antique brass',
    bg: '#181411',
    bgBottom: '#110E0C',
    fg: '#F5EFE6',
    accent: '#D4A853',
    border: '#8C7248',
    muted: '#B5A38C',
    grain: 'rgba(245, 235, 215, 0.025)',
  },
  {
    id: 'terracotta',
    label: 'Banaras Terracotta',
    note: 'Deep kumkum • Warm ivory',
    bg: '#361511',
    bgBottom: '#250D0A',
    fg: '#FAF3E8',
    accent: '#E09A48',
    border: '#C48E48',
    muted: '#DFC5B4',
    grain: 'rgba(255, 232, 200, 0.028)',
  },
  {
    id: 'sandalwood',
    label: 'Sandalwood & Sepia',
    note: 'Chandan wash • Umber ink',
    bg: '#EFE5D4',
    bgBottom: '#E3D4BC',
    fg: '#2A2018',
    accent: '#8C5A2B',
    border: '#B09268',
    muted: '#6B5540',
    grain: 'rgba(80, 50, 20, 0.035)',
  },
  {
    id: 'neelakantha',
    label: 'Midnight Neelakantha',
    note: 'Sacred indigo • Brass rule',
    bg: '#131B26',
    bgBottom: '#0C121A',
    fg: '#F1EDE4',
    accent: '#CFA65C',
    border: '#6E6652',
    muted: '#A6B0BD',
    grain: 'rgba(220, 230, 255, 0.025)',
  },
  {
    id: 'dawn',
    label: 'Varanasi Dawn',
    note: 'Amber horizon • Charcoal',
    bg: '#FBF4E4',
    bgBottom: '#EFE0C2',
    fg: '#241A13',
    accent: '#B9442B',
    border: '#C09248',
    muted: '#735D45',
    grain: 'rgba(130, 75, 25, 0.03)',
  },
];

type CardFormat = 'story' | 'square' | 'poster';
type LayoutStyle = 'centered' | 'editorial';
type CrestStyle = 'om' | 'shri' | 'rule';
type VerseScale = 'balanced' | 'monumental';
type StudioTab = 'verse' | 'edition' | 'export';

const FORMATS: Array<{ id: CardFormat; label: string; ratio: string; w: number; h: number }> = [
  { id: 'story', label: 'Story / Status', ratio: '9:16', w: 1080, h: 1920 },
  { id: 'poster', label: 'Editorial Poster', ratio: '4:5', w: 1080, h: 1350 },
  { id: 'square', label: 'Square Folio', ratio: '1:1', w: 1080, h: 1080 },
];

interface CatalogOption {
  slug: string;
  title: string;
}

interface VerseOption {
  verse_number: number;
  section_title: string | null;
  original_text: string;
  transliterations?: Record<string, string>;
  translations?: Record<string, { fullMeaning?: string }>;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const result: string[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) {
      result.push('');
      continue;
    }
    if (ctx.measureText(line).width <= maxWidth) {
      result.push(line);
      continue;
    }
    const words = line.split(/\s+/);
    let cur = '';
    for (const w of words) {
      const candidate = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(candidate).width > maxWidth && cur) {
        result.push(cur);
        cur = w;
      } else {
        cur = candidate;
      }
    }
    if (cur) result.push(cur);
  }
  return result;
}

function drawCornerFillet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number,
  size: number
) {
  ctx.beginPath();
  ctx.moveTo(x, y + dy * size);
  ctx.lineTo(x, y);
  ctx.lineTo(x + dx * size, y);
  ctx.stroke();
}

function VerseCardsStudio() {
  const { dict } = useLanguage();
  useCompanionPageContext({ page: 'cards' });
  const searchParams = useSearchParams();
  const initialSlug = searchParams.get('slug') || '';
  const initialVerse = Number(searchParams.get('verse') || '1');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>('verse');
  const [catalog, setCatalog] = useState<CatalogOption[]>([]);
  const [selectedSlug, setSelectedSlug] = useState(initialSlug);
  const [verses, setVerses] = useState<VerseOption[]>([]);
  const [selectedVerseNum, setSelectedVerseNum] = useState(initialVerse);

  const [verseText, setVerseText] = useState(
    'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥'
  );
  const [transliteration, setTransliteration] = useState(
    'karmaṇy-evādhikāras te mā phaleṣu kadācana |\nmā karma-phala-hetur bhūr mā te saṅgo ’stv akarmaṇi ||'
  );
  const [meaning, setMeaning] = useState(
    'You have the right to action alone, never to its fruits. Let not the fruits of action be your motive, nor let there be attachment to inaction.'
  );
  const [attribution, setAttribution] = useState('Bhagavad Gita 2.47 • NityaDham Verified Archive');

  const [editionId, setEditionId] = useState('parchment');
  const [format, setFormat] = useState<CardFormat>('story');
  const [layoutStyle, setLayoutStyle] = useState<LayoutStyle>('centered');
  const [crestStyle, setCrestStyle] = useState<CrestStyle>('om');
  const [verseScale, setVerseScale] = useState<VerseScale>('balanced');
  const [showTranslit, setShowTranslit] = useState(true);
  const [showMeaning, setShowMeaning] = useState(true);
  const [fontsReady, setFontsReady] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const edition = EDITIONS.find((e) => e.id === editionId) ?? EDITIONS[0]!;
  const formatMeta = FORMATS.find((f) => f.id === format) ?? FORMATS[0]!;
  const width = formatMeta.w;
  const height = formatMeta.h;

  useEffect(() => {
    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.ready.then(() => setFontsReady(true)).catch(() => setFontsReady(true));
    } else {
      setFontsReady(true);
    }
  }, []);

  useEffect(() => {
    fetch('/api/scriptures')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) =>
        setCatalog(
          (d.items ?? []).map((i: { slug: string; title: string }) => ({
            slug: i.slug,
            title: i.title,
          }))
        )
      )
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!selectedSlug) return;
    fetch(`/api/scriptures/${encodeURIComponent(selectedSlug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.scripture) return;
        const sc = d.scripture as {
          title: string;
          source_name?: string;
          verses: VerseOption[];
        };
        setVerses(sc.verses ?? []);
        const target =
          sc.verses?.find((v) => v.verse_number === selectedVerseNum) ?? sc.verses?.[0];
        if (target) {
          setVerseText(target.original_text);
          const iast = target.transliterations?.iast || target.transliterations?.IAST || '';
          setTransliteration(iast);
          setMeaning(
            target.translations?.en?.fullMeaning ||
              target.translations?.hi?.fullMeaning ||
              ''
          );
          setAttribution(
            `${sc.title}${
              target.section_title ? ` • ${target.section_title}` : ` • Verse ${target.verse_number}`
            } • ${sc.source_name || 'NityaDham Verified Archive'}`
          );
          setSelectedVerseNum(target.verse_number);
        }
      })
      .catch(() => undefined);
  }, [selectedSlug, selectedVerseNum]);

  const drawArtwork = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Subtle paper wash background
    if (edition.bgBottom) {
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, edition.bg);
      grad.addColorStop(1, edition.bgBottom);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = edition.bg;
    }
    ctx.fillRect(0, 0, width, height);

    // 2. Deterministic fine-art paper grain stipple (zero external images)
    ctx.fillStyle = edition.grain;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const dotCount = format === 'story' ? 3200 : 2200;
    for (let i = 0; i < dotCount; i++) {
      const gx = rand() * width;
      const gy = rand() * height;
      const r = rand() < 0.7 ? 1 : 1.5;
      ctx.fillRect(gx, gy, r, r);
    }

    // 3. Double architectural mitered temple frame + geometric corner fillets
    const padOuter = format === 'square' ? 54 : 62;
    const padInner = padOuter + 20;

    ctx.strokeStyle = edition.border;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(padOuter, padOuter, width - padOuter * 2, height - padOuter * 2);

    ctx.globalAlpha = 0.38;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(padInner, padInner, width - padInner * 2, height - padInner * 2);

    // Corner brackets inside the frame
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2.5;
    const bracket = 34;
    const bOff = padInner + 14;
    drawCornerFillet(ctx, bOff, bOff, 1, 1, bracket);
    drawCornerFillet(ctx, width - bOff, bOff, -1, 1, bracket);
    drawCornerFillet(ctx, bOff, height - bOff, 1, -1, bracket);
    drawCornerFillet(ctx, width - bOff, height - bOff, -1, -1, bracket);
    ctx.globalAlpha = 1;

    // Typography stacks
    const devanagariFont = '"Noto Serif Devanagari", "Tiro Devanagari", Georgia, serif';
    const displayFont = '"Cormorant Garamond", Georgia, serif';
    const sansFont = '"Plus Jakarta Sans", system-ui, sans-serif';

    const contentPadX = layoutStyle === 'editorial' ? 148 : 138;
    const maxTextWidth = width - contentPadX * 2;
    const isCentered = layoutStyle === 'centered';
    const anchorX = isCentered ? width / 2 : contentPadX;
    ctx.textAlign = isCentered ? 'center' : 'left';

    // Top edition crest
    const topY = format === 'story' ? 250 : format === 'poster' ? 186 : 152;
    ctx.fillStyle = edition.accent;
    if (crestStyle === 'om') {
      ctx.font = `600 ${format === 'square' ? 46 : 56}px ${devanagariFont}`;
      ctx.fillText('ॐ', anchorX, topY);
    } else if (crestStyle === 'shri') {
      ctx.font = `600 ${format === 'square' ? 30 : 36}px ${devanagariFont}`;
      ctx.fillText('॥ श्री ॥', anchorX, topY);
    } else {
      ctx.strokeStyle = edition.accent;
      ctx.lineWidth = 2;
      const rx = isCentered ? width / 2 - 42 : contentPadX;
      ctx.beginPath();
      ctx.moveTo(rx, topY - 12);
      ctx.lineTo(rx + 84, topY - 12);
      ctx.stroke();
    }

    // Measure vertical block height so composition sits optically centered
    const scaleBoost = verseScale === 'monumental' ? 1.14 : 1;
    const baseVerseSize = format === 'story' ? 54 : format === 'poster' ? 46 : 42;
    const verseFontSize = Math.round(baseVerseSize * scaleBoost);
    const verseLineH = Math.round(verseFontSize * 1.62);

    ctx.font = `500 ${verseFontSize}px ${devanagariFont}`;
    const verseLines = wrapLines(ctx, verseText, maxTextWidth);

    const translitSize = format === 'story' ? 26 : 22;
    const translitLineH = Math.round(translitSize * 1.5);
    ctx.font = `italic 400 ${translitSize}px ${displayFont}`;
    const translitLines =
      showTranslit && transliteration.trim()
        ? wrapLines(ctx, transliteration, maxTextWidth - 20)
        : [];

    const meaningSize = format === 'story' ? 31 : format === 'poster' ? 27 : 24;
    const meaningLineH = Math.round(meaningSize * 1.5);
    ctx.font = `400 ${meaningSize}px ${displayFont}`;
    const meaningLines =
      showMeaning && meaning.trim() ? wrapLines(ctx, meaning, maxTextWidth - 16) : [];

    const blockHeight =
      verseLines.length * verseLineH +
      (translitLines.length ? 26 + translitLines.length * translitLineH : 0) +
      (meaningLines.length ? 76 + meaningLines.length * meaningLineH : 0);

    const safeTop = topY + (format === 'story' ? 92 : 66);
    const safeBottom = height - (format === 'story' ? 210 : 158);
    let y = safeTop + Math.max(24, (safeBottom - safeTop - blockHeight) * 0.44);

    // 4. Original Devanagari Verse (preserved verbatim)
    ctx.fillStyle = edition.fg;
    ctx.font = `500 ${verseFontSize}px ${devanagariFont}`;
    for (const line of verseLines) {
      if (line) ctx.fillText(line, anchorX, y);
      y += verseLineH;
    }

    // 5. Optional IAST Transliteration
    if (translitLines.length > 0) {
      y += 14;
      ctx.fillStyle = edition.muted;
      ctx.font = `italic 400 ${translitSize}px ${displayFont}`;
      for (const line of translitLines) {
        if (line) ctx.fillText(line, anchorX, y);
        y += translitLineH;
      }
    }

    // 6. Geometric Diamond-and-Hairline Ornamental Divider
    if (meaningLines.length > 0) {
      y += 28;
      ctx.strokeStyle = edition.accent;
      ctx.fillStyle = edition.accent;
      ctx.lineWidth = 1.6;
      if (isCentered) {
        const cx = width / 2;
        ctx.beginPath();
        ctx.moveTo(cx - 120, y);
        ctx.lineTo(cx - 16, y);
        ctx.moveTo(cx + 16, y);
        ctx.lineTo(cx + 120, y);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx, y - 7);
        ctx.lineTo(cx + 7, y);
        ctx.lineTo(cx, y + 7);
        ctx.lineTo(cx - 7, y);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(contentPadX, y);
        ctx.lineTo(contentPadX + 120, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(contentPadX + 132, y - 5);
        ctx.lineTo(contentPadX + 137, y);
        ctx.lineTo(contentPadX + 132, y + 5);
        ctx.lineTo(contentPadX + 127, y);
        ctx.closePath();
        ctx.fill();
      }

      y += 48;
      ctx.fillStyle = edition.fg;
      ctx.globalAlpha = 0.92;
      ctx.font = `400 ${meaningSize}px ${displayFont}`;
      for (const line of meaningLines) {
        if (line) ctx.fillText(line, anchorX, y);
        y += meaningLineH;
      }
      ctx.globalAlpha = 1;
    }

    // 7. Editorial Colophon Footer (verified attribution + subtle brand mark)
    const footerY = height - (format === 'square' ? 104 : 132);
    ctx.strokeStyle = edition.border;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padInner + 48, footerY - 38);
    ctx.lineTo(width - padInner - 48, footerY - 38);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.fillStyle = edition.accent;
    ctx.font = `600 20px ${sansFont}`;
    ctx.fillText(attribution.toUpperCase(), width / 2, footerY, width - padInner * 2 - 48);

    ctx.fillStyle = edition.muted;
    ctx.font = `500 16px ${displayFont}`;
    ctx.fillText('NITYADHAM  •  DIGITAL POOJA GHAR', width / 2, footerY + 30);
  }, [
    width,
    height,
    format,
    edition,
    layoutStyle,
    crestStyle,
    verseScale,
    verseText,
    transliteration,
    meaning,
    attribution,
    showTranslit,
    showMeaning,
  ]);

  useEffect(() => {
    drawArtwork();
  }, [drawArtwork, fontsReady]);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2600);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `nityadham-${editionId}-${format}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    notify(`Downloaded ${formatMeta.w}×${formatMeta.h} PNG`);
  };

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      handleDownload();
      return;
    }
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        notify('Artwork copied to clipboard');
      } catch {
        handleDownload();
      }
    });
  };

  const handleShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !navigator.share) {
      handleDownload();
      return;
    }
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `nityadham-${format}.png`, { type: 'image/png' });
      try {
        await navigator.share({ files: [file], title: attribution, text: meaning });
      } catch {
        // cancelled
      }
    });
  };

  const tabs: Array<{ id: StudioTab; num: string; label: string }> = [
    { id: 'verse', num: '01', label: 'Verse' },
    { id: 'edition', num: '02', label: 'Edition & Type' },
    { id: 'export', num: '03', label: 'Export' },
  ];

  return (
    <div className="space-y-8">
      {/* Editorial Studio Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-border-subtle">
        <div className="space-y-2 max-w-2xl">
          <p className="editorial-eyebrow">{dict.cards.eyebrow}</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-text-primary">
            {dict.cards.title}
          </h1>
          <p className="text-sm sm:text-base text-text-secondary font-serif">
            {dict.cards.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyImage}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-subtle text-xs font-medium text-text-secondary hover:text-text-primary hover:border-accent-gold transition-colors"
          >
            {feedback === 'Artwork copied to clipboard' ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            Copy Image
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-accent-primary hover:bg-accent-primary-hover text-parchment text-xs font-medium transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Download PNG
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="text-xs font-medium text-accent-primary border-l-2 border-accent-primary pl-3 py-1"
        >
          {feedback}
        </div>
      )}

      {/* Full-Bleed Split Atelier Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Editorial Inspector — Zero Boxed Card Soup */}
        <div className="lg:col-span-5 space-y-6 order-2 lg:order-1">
          {/* Underline Studio Tab Rail */}
          <div
            role="tablist"
            aria-label="Studio inspector tabs"
            className="flex border-b border-border-subtle gap-6 overflow-x-auto"
          >
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(t.id)}
                  className={`relative pb-3 text-xs tracking-[0.06em] whitespace-nowrap transition-colors flex items-baseline gap-1.5 ${
                    active ? 'text-text-primary font-semibold' : 'text-text-muted hover:text-text-primary'
                  }`}
                >
                  <span className="font-mono text-[10px] text-accent-gold">{t.num}</span>
                  <span>{t.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 inset-x-0 h-[2px] bg-accent-primary"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab 01 — Verse Content */}
          {activeTab === 'verse' && (
            <div className="space-y-6 sanctuary-enter">
              {catalog.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="card-scripture" className="editorial-eyebrow block mb-1.5">
                      Verified Scripture
                    </label>
                    <select
                      id="card-scripture"
                      value={selectedSlug}
                      onChange={(e) => {
                        setSelectedSlug(e.target.value);
                        setSelectedVerseNum(1);
                      }}
                      className="w-full py-2.5 bg-transparent border-b border-border-strong focus:border-accent-primary text-sm text-text-primary focus:outline-none"
                    >
                      <option value="">Bhagavad Gita 2.47 (Default)</option>
                      {catalog.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  {verses.length > 0 && (
                    <div>
                      <label htmlFor="card-verse" className="editorial-eyebrow block mb-1.5">
                        Verse
                      </label>
                      <select
                        id="card-verse"
                        value={selectedVerseNum}
                        onChange={(e) => setSelectedVerseNum(Number(e.target.value))}
                        className="w-full py-2.5 bg-transparent border-b border-border-strong focus:border-accent-primary text-sm text-text-primary focus:outline-none"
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
                <label htmlFor="card-verse-text" className="editorial-eyebrow block mb-1.5">
                  Original Verse Text (Devanagari)
                </label>
                <textarea
                  id="card-verse-text"
                  rows={3}
                  value={verseText}
                  onChange={(e) => setVerseText(e.target.value)}
                  className="w-full py-2.5 bg-transparent border-b border-border-strong focus:border-accent-primary text-base devanagari-text text-text-primary focus:outline-none resize-none"
                />
              </div>

              <div>
                <label htmlFor="card-translit" className="editorial-eyebrow block mb-1.5">
                  IAST Transliteration (Optional)
                </label>
                <textarea
                  id="card-translit"
                  rows={2}
                  value={transliteration}
                  onChange={(e) => setTransliteration(e.target.value)}
                  className="w-full py-2 bg-transparent border-b border-border-strong focus:border-accent-primary text-sm italic font-serif text-text-secondary focus:outline-none resize-none"
                />
              </div>

              <div>
                <label htmlFor="card-meaning" className="editorial-eyebrow block mb-1.5">
                  Translation / Meaning
                </label>
                <textarea
                  id="card-meaning"
                  rows={3}
                  value={meaning}
                  onChange={(e) => setMeaning(e.target.value)}
                  className="w-full py-2 bg-transparent border-b border-border-strong focus:border-accent-primary text-sm font-serif text-text-primary focus:outline-none resize-none"
                />
              </div>

              <div>
                <label htmlFor="card-attrib" className="editorial-eyebrow block mb-1.5">
                  Verified Attribution
                </label>
                <input
                  id="card-attrib"
                  type="text"
                  value={attribution}
                  onChange={(e) => setAttribution(e.target.value)}
                  className="w-full py-2 bg-transparent border-b border-border-strong focus:border-accent-primary text-xs tracking-wide text-text-secondary focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Tab 02 — Edition & Typography */}
          {activeTab === 'edition' && (
            <div className="space-y-7 sanctuary-enter">
              <div className="space-y-3">
                <p className="editorial-eyebrow">Fine-Art Paper Editions</p>
                <div className="grid grid-cols-2 gap-3">
                  {EDITIONS.map((ed) => {
                    const active = editionId === ed.id;
                    return (
                      <button
                        key={ed.id}
                        type="button"
                        onClick={() => setEditionId(ed.id)}
                        className={`text-left p-3 rounded-xl border transition-all ${
                          active
                            ? 'border-accent-primary bg-bg-surface/80'
                            : 'border-border-subtle hover:border-border-strong bg-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-2">
                          <span
                            className="w-6 h-6 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: ed.bg }}
                          />
                          <span
                            className="w-4 h-4 rounded-full border border-black/10 shrink-0"
                            style={{ backgroundColor: ed.accent }}
                          />
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: ed.border }}
                          />
                        </div>
                        <p className="text-xs font-semibold text-text-primary leading-tight">
                          {ed.label}
                        </p>
                        <p className="text-[11px] text-text-muted mt-0.5">{ed.note}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="editorial-rule" />

              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-2">
                  <p className="editorial-eyebrow">Layout</p>
                  <div className="flex flex-col gap-1.5">
                    {([
                      { id: 'centered', label: 'Centered Folio' },
                      { id: 'editorial', label: 'Editorial Left' },
                    ] as const).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLayoutStyle(opt.id)}
                        className={`text-left px-3 py-2 text-xs border-l-2 transition-colors ${
                          layoutStyle === opt.id
                            ? 'border-accent-primary text-text-primary font-semibold bg-bg-surface/65'
                            : 'border-border-subtle text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="editorial-eyebrow">Verse Scale</p>
                  <div className="flex flex-col gap-1.5">
                    {([
                      { id: 'balanced', label: 'Balanced' },
                      { id: 'monumental', label: 'Monumental' },
                    ] as const).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setVerseScale(opt.id)}
                        className={`text-left px-3 py-2 text-xs border-l-2 transition-colors ${
                          verseScale === opt.id
                            ? 'border-accent-primary text-text-primary font-semibold bg-bg-surface/65'
                            : 'border-border-subtle text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="editorial-eyebrow">Sacred Crest</p>
                <div className="flex gap-2">
                  {([
                    { id: 'om', label: 'ॐ' },
                    { id: 'shri', label: '॥ श्री ॥' },
                    { id: 'rule', label: 'Minimal Rule' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCrestStyle(opt.id)}
                      className={`flex-1 py-2 px-3 rounded-lg border text-xs transition-colors ${
                        crestStyle === opt.id
                          ? 'border-accent-primary bg-bg-surface text-text-primary font-semibold'
                          : 'border-border-subtle text-text-secondary hover:border-border-strong'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer text-text-primary">
                  <input
                    type="checkbox"
                    checked={showTranslit}
                    onChange={(e) => setShowTranslit(e.target.checked)}
                    className="accent-accent-primary w-4 h-4"
                  />
                  Show Transliteration
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer text-text-primary">
                  <input
                    type="checkbox"
                    checked={showMeaning}
                    onChange={(e) => setShowMeaning(e.target.checked)}
                    className="accent-accent-primary w-4 h-4"
                  />
                  Show Meaning
                </label>
              </div>
            </div>
          )}

          {/* Tab 03 — Export */}
          {activeTab === 'export' && (
            <div className="space-y-6 sanctuary-enter">
              <div className="space-y-3">
                <p className="editorial-eyebrow">Publication Format</p>
                <div className="divide-y divide-border-subtle border-y border-border-subtle">
                  {FORMATS.map((f) => {
                    const active = format === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFormat(f.id)}
                        className={`w-full py-3.5 px-2 flex items-center justify-between text-left transition-colors ${
                          active ? 'bg-bg-surface/70' : 'hover:bg-bg-surface/40'
                        }`}
                      >
                        <div>
                          <p className={`text-sm ${active ? 'font-semibold text-text-primary' : 'text-text-secondary'}`}>
                            {f.label}
                          </p>
                          <p className="text-[11px] font-mono text-text-muted">
                            {f.w} × {f.h} px • {f.ratio}
                          </p>
                        </div>
                        <span
                          className={`w-3 h-3 rounded-full border ${
                            active
                              ? 'bg-accent-primary border-accent-primary'
                              : 'border-border-strong'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-accent-primary hover:bg-accent-primary-hover text-parchment text-sm font-medium transition-colors"
                >
                  <Download className="w-4 h-4" /> Download High-Res PNG
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full border border-border-strong text-sm text-text-primary hover:border-accent-gold transition-colors"
                >
                  <Share2 className="w-4 h-4" /> Share
                </button>
              </div>
              <p className="text-xs text-text-muted leading-relaxed">
                Rendered locally on your device at full print-ready resolution using authentic Devanagari and Cormorant Garamond webfonts. Original scripture text is never silently altered.
              </p>
            </div>
          )}
        </div>

        {/* Right Museum Gallery Presentation Stage */}
        <div className="lg:col-span-7 order-1 lg:order-2">
          <div
            className="rounded-2xl overflow-hidden border border-[#2d2620]"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, #2a221c 0%, #191411 65%, #120e0b 100%)',
            }}
          >
            {/* Stage Top Bar */}
            <div className="px-4 sm:px-6 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#c7b9a6]">
              <div className="flex items-center gap-2.5">
                <span className="uppercase tracking-[0.2em] text-[#d4a853] font-medium">
                  {edition.label}
                </span>
                <span className="text-white/25">•</span>
                <span className="font-mono">{formatMeta.w} × {formatMeta.h} px</span>
              </div>
              <div className="flex items-center gap-1">
                {FORMATS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormat(f.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors ${
                      format === f.id
                        ? 'bg-[#d4a853] text-[#161210] font-semibold'
                        : 'text-[#bfb09d] hover:text-white'
                    }`}
                  >
                    {f.ratio}
                  </button>
                ))}
              </div>
            </div>

            {/* Artwork Mount */}
            <div className="p-6 sm:p-10 flex items-center justify-center min-h-[380px] sm:min-h-[560px]">
              <canvas
                ref={canvasRef}
                aria-label={`Live verse card preview: ${attribution}`}
                className={`max-w-full shadow-[0_32px_70px_-18px_rgba(0,0,0,0.8)] ${
                  format === 'story'
                    ? 'max-h-[540px] sm:max-h-[600px] w-auto'
                    : format === 'poster'
                      ? 'max-h-[500px] sm:max-h-[560px] w-auto'
                      : 'max-h-[420px] sm:max-h-[480px] w-auto'
                }`}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VerseCardsPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-text-muted font-serif">Opening Verse Card Atelier…</div>}>
      <VerseCardsStudio />
    </Suspense>
  );
}
