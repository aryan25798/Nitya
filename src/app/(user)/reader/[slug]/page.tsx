'use client';

import React, { use, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Download,
  Pause,
  Play,
  Repeat,
  Share2,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { idbGet, idbPut } from '@/lib/offline/idb';

interface Verse {
  id: string;
  verse_number: number;
  section_title: string | null;
  original_text: string;
  meter: string | null;
  provenance: string;
  translations: Record<
    string,
    {
      wordByWord?: Array<{ word: string; meaning: string }>;
      fullMeaning: string;
      explanation?: string | null;
      provenance: string;
    }
  >;
  transliterations: Record<string, string>;
}

interface ScriptureDetail {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  category: string;
  deity: string | null;
  original_language: string;
  summary: string | null;
  copyright_info: string;
  source_name: string | null;
  author_or_lineage: string | null;
  verses: Verse[];
}

const FONT_SIZES = {
  sm: 'text-lg',
  md: 'text-xl sm:text-2xl',
  lg: 'text-2xl sm:text-3xl',
  xl: 'text-3xl sm:text-4xl',
} as const;

export default function ScriptureReaderPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [scripture, setScripture] = useState<ScriptureDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [showTranslit, setShowTranslit] = useState(true);
  const [showWords, setShowWords] = useState(false);
  const [showMeaning, setShowMeaning] = useState(true);
  const [fontSize, setFontSize] = useState<keyof typeof FONT_SIZES>('md');
  const [savedOffline, setSavedOffline] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Audio / Browser TTS Playback Engine
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeVerseIdx, setActiveVerseIdx] = useState<number>(0);
  const [rate, setRate] = useState(0.95);
  const [repeatTarget, setRepeatTarget] = useState<1 | 3 | 11 | 108>(1);
  const [repeatCount, setRepeatCount] = useState(0);
  const stopFlagRef = useRef(false);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/scriptures/${slug}`);
        if (res.ok) {
          const data = await res.json();
          setScripture(data.scripture);
          // Save reading history (best effort)
          fetch('/api/nitya/history', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scriptureSlug: slug, lastVerseNumber: 1 }),
          }).catch(() => undefined);
          await idbPut('reading_history', {
            scriptureSlug: slug,
            title: data.scripture.title,
            lastReadAt: new Date().toISOString(),
          });
        } else {
          const cached = await idbGet<ScriptureDetail>('scriptures', slug);
          if (cached) {
            setScripture(cached);
            setSavedOffline(true);
          }
        }
      } catch {
        const cached = await idbGet<ScriptureDetail>('scriptures', slug);
        if (cached) {
          setScripture(cached);
          setSavedOffline(true);
        }
      } finally {
        const offlineRec = await idbGet<ScriptureDetail>('scriptures', slug);
        setSavedOffline(Boolean(offlineRec));
        setLoading(false);
      }
    };
    load();
    return () => {
      stopFlagRef.current = true;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [slug]);

  const handleSaveOffline = async () => {
    if (!scripture) return;
    await idbPut('scriptures', scripture);
    setSavedOffline(true);
    flash('Saved locally for offline reading');
  };

  const handleBookmark = async () => {
    if (!scripture) return;
    await idbPut('bookmarks', {
      id: `${scripture.slug}:0`,
      scriptureSlug: scripture.slug,
      title: scripture.title,
      verseNumber: 0,
      createdAt: new Date().toISOString(),
    });
    fetch('/api/nitya/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scriptureSlug: scripture.slug, verseNumber: 0 }),
    }).catch(() => undefined);
    setBookmarked(true);
    flash('Saved to My Nitya bookmarks');
  };

  const speakSequence = (startVerseIdx: number, currentRep: number) => {
    if (!scripture || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      flash('Browser speech synthesis unavailable on this device');
      setIsPlaying(false);
      return;
    }
    if (stopFlagRef.current) {
      setIsPlaying(false);
      return;
    }
    const v = scripture.verses[startVerseIdx];
    if (!v) {
      if (currentRep + 1 < repeatTarget) {
        setRepeatCount(currentRep + 1);
        speakSequence(0, currentRep + 1);
      } else {
        setIsPlaying(false);
        setRepeatCount(0);
      }
      return;
    }
    setActiveVerseIdx(startVerseIdx);
    const el = document.getElementById(`verse-${v.verse_number}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });

    const text = v.transliterations?.IAST || v.original_text;
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = rate;
    utter.lang = v.original_text ? 'hi-IN' : 'en-IN';
    utter.onend = () => {
      if (!stopFlagRef.current) {
        speakSequence(startVerseIdx + 1, currentRep);
      }
    };
    utter.onerror = () => setIsPlaying(false);
    window.speechSynthesis.speak(utter);
  };

  const toggleAudio = () => {
    if (isPlaying) {
      stopFlagRef.current = true;
      window.speechSynthesis?.cancel();
      setIsPlaying(false);
    } else {
      stopFlagRef.current = false;
      setIsPlaying(true);
      setRepeatCount(0);
      speakSequence(activeVerseIdx, 0);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-text-muted">Opening sacred text…</div>;
  }

  if (!scripture) {
    return (
      <div className="py-16 text-center space-y-3">
        <p className="font-display text-2xl">Scripture not found</p>
        <Link href="/library" className="text-sm text-accent-primary hover:underline">
          ← Return to Sacred Library
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-20">
      {toast && (
        <div
          role="status"
          className="fixed top-20 right-4 z-50 px-4 py-2 rounded-full bg-stone text-parchment text-xs shadow-lg"
        >
          {toast}
        </div>
      )}

      <Link href="/library" className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary">
        <ArrowLeft className="w-3.5 h-3.5" /> Sacred Library
      </Link>

      {/* Scripture Header */}
      <header className="rounded-2xl border border-border-subtle bg-bg-elevated p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="uppercase tracking-wider px-2.5 py-0.5 rounded bg-[var(--badge-bg)] text-[var(--badge-text)] font-medium">
            {scripture.category.replace('_', ' ')}
          </span>
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" /> Traditional Verified
          </span>
          <span className="text-text-muted">{scripture.original_language}</span>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-text-primary">{scripture.title}</h1>
        {scripture.subtitle && <p className="devanagari-text text-base text-accent-sandalwood">{scripture.subtitle}</p>}
        {scripture.summary && <p className="font-serif text-sm text-text-secondary leading-relaxed">{scripture.summary}</p>}

        {/* Reader Action Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border-subtle">
          <button
            type="button"
            onClick={handleSaveOffline}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border-subtle bg-bg-surface text-xs hover:border-accent-gold"
          >
            {savedOffline ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Download className="w-3.5 h-3.5" />}
            {savedOffline ? 'Saved Offline' : 'Save Offline'}
          </button>
          <button
            type="button"
            onClick={handleBookmark}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border-subtle bg-bg-surface text-xs hover:border-accent-gold"
          >
            <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-accent-primary text-accent-primary' : ''}`} />
            {bookmarked ? 'Saved' : 'Save Prayer'}
          </button>
          <Link
            href={`/cards?slug=${encodeURIComponent(scripture.slug)}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border-subtle bg-bg-surface text-xs hover:border-accent-gold"
          >
            <Share2 className="w-3.5 h-3.5" />
            Verse Card
          </Link>
        </div>
      </header>

      {/* Typography & Layer Controls */}
      <div className="rounded-xl border border-border-subtle bg-bg-surface p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
            className="px-2.5 py-1 rounded-full bg-bg-elevated border border-border-subtle font-medium"
          >
            Meaning: {lang === 'en' ? 'English' : 'हिन्दी'}
          </button>
          <button
            type="button"
            onClick={() => setShowTranslit(!showTranslit)}
            className={`px-2.5 py-1 rounded-full border ${
              showTranslit ? 'bg-accent-primary text-parchment border-accent-primary' : 'bg-bg-elevated border-border-subtle'
            }`}
          >
            IAST
          </button>
          <button
            type="button"
            onClick={() => setShowWords(!showWords)}
            className={`px-2.5 py-1 rounded-full border ${
              showWords ? 'bg-accent-primary text-parchment border-accent-primary' : 'bg-bg-elevated border-border-subtle'
            }`}
          >
            Word Meaning
          </button>
          <button
            type="button"
            onClick={() => setShowMeaning(!showMeaning)}
            className={`px-2.5 py-1 rounded-full border ${
              showMeaning ? 'bg-accent-primary text-parchment border-accent-primary' : 'bg-bg-elevated border-border-subtle'
            }`}
          >
            Full Meaning
          </button>
        </div>
        <div className="flex items-center gap-1">
          {(['sm', 'md', 'lg', 'xl'] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setFontSize(sz)}
              className={`px-2 py-1 rounded uppercase ${
                fontSize === sz ? 'bg-stone text-parchment' : 'bg-bg-elevated border border-border-subtle'
              }`}
            >
              {sz}
            </button>
          ))}
        </div>
      </div>

      {/* Audio / Recitation Controls */}
      <div className="rounded-xl border border-border-subtle bg-bg-elevated p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleAudio}
            aria-label={isPlaying ? 'Pause recitation' : 'Play recitation'}
            className="w-10 h-10 rounded-full bg-accent-primary text-parchment flex items-center justify-center shrink-0"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
          <div>
            <p className="text-xs font-medium flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-accent-gold" /> Guided Recitation (TTS Fallback)
            </p>
            <p className="text-[11px] text-text-muted">
              Verse {activeVerseIdx + 1} of {scripture.verses.length} • Repeat {repeatCount + 1}/{repeatTarget}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <select
            aria-label="Playback speed"
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
            className="px-2 py-1 rounded border border-border-subtle bg-bg-surface"
          >
            <option value={0.75}>0.75x</option>
            <option value={0.95}>1.0x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
          </select>
          <div className="inline-flex items-center gap-1">
            <Repeat className="w-3.5 h-3.5 text-text-muted" />
            {([1, 3, 11, 108] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRepeatTarget(r)}
                className={`px-2 py-1 rounded border ${
                  repeatTarget === r ? 'bg-accent-gold/20 border-accent-gold text-text-primary font-medium' : 'border-border-subtle bg-bg-surface'
                }`}
              >
                {r}×
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Verses */}
      <div className="space-y-5">
        {scripture.verses.map((v, idx) => {
          const active = isPlaying && activeVerseIdx === idx;
          const tr = v.translations?.[lang] || v.translations?.en;
          return (
            <article
              key={v.id}
              id={`verse-${v.verse_number}`}
              className={`rounded-2xl border p-6 sm:p-8 space-y-4 transition ${
                active
                  ? 'border-accent-saffron bg-bg-elevated shadow-diya'
                  : 'border-border-subtle bg-bg-elevated'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-text-muted">
                <span className="font-medium text-accent-sandalwood">
                  {v.section_title || `Verse ${v.verse_number}`}
                </span>
                <span>{v.meter || ''}</span>
              </div>

              <p className={`devanagari-text whitespace-pre-line text-center text-text-primary ${FONT_SIZES[fontSize]}`}>
                {v.original_text}
              </p>

              {showTranslit && v.transliterations?.IAST && (
                <p className="font-serif italic text-sm sm:text-base text-center whitespace-pre-line text-text-secondary">
                  {v.transliterations.IAST}
                </p>
              )}

              {showWords && tr?.wordByWord && tr.wordByWord.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3 border-t border-border-subtle/70">
                  {tr.wordByWord.map((w, i) => (
                    <div key={i} className="text-xs bg-bg-surface rounded-lg px-3 py-2 border border-border-subtle/60">
                      <span className="font-medium text-text-primary">{w.word}: </span>
                      <span className="text-text-secondary">{w.meaning}</span>
                    </div>
                  ))}
                </div>
              )}

              {showMeaning && tr?.fullMeaning && (
                <div className="pt-3 border-t border-border-subtle/70 space-y-1">
                  <span className="text-[10px] uppercase tracking-widest text-text-muted">
                    {tr.provenance === 'ai_assisted' ? 'AI-Assisted Explanation' : 'Traditional Meaning'}
                  </span>
                  <p className="font-serif text-sm sm:text-base text-text-secondary leading-relaxed">
                    {tr.fullMeaning}
                  </p>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Scholarly Attribution Footer */}
      <footer className="rounded-xl border border-border-subtle bg-bg-surface p-5 text-xs text-text-muted space-y-1">
        <p><strong className="text-text-primary">Source Attribution:</strong> {scripture.source_name || 'Traditional Public Domain Heritage'}</p>
        {scripture.author_or_lineage && <p><strong className="text-text-primary">Author / Lineage:</strong> {scripture.author_or_lineage}</p>}
        <p><strong className="text-text-primary">License:</strong> {scripture.copyright_info}</p>
      </footer>
    </div>
  );
}
