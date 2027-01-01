'use client';

import React, { use, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Compass,
  Copy,
  Download,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  Share2,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { idbGet, idbPut } from '@/lib/offline/idb';
import { useCompanion, useCompanionPageContext } from '@/components/user/CompanionContext';
import { useLanguage } from '@/components/i18n/LanguageContext';
import { LANGUAGE_META, SUPPORTED_LANGUAGES, type AppLanguage } from '@/lib/i18n/types';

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
  audioAssets?: Array<{ url?: string; title?: string }>;
}

const FONT_SIZES = {
  sm: 'text-lg',
  md: 'text-xl sm:text-2xl',
  lg: 'text-2xl sm:text-3xl',
  xl: 'text-3xl sm:text-4xl',
} as const;

export default function ScriptureReaderPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { dict, translationLanguage } = useLanguage();
  const [scripture, setScripture] = useState<ScriptureDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<AppLanguage>(translationLanguage || 'en');

  useEffect(() => {
    setLang(translationLanguage);
  }, [translationLanguage]);
  const [showTranslit, setShowTranslit] = useState(true);
  const [showWords, setShowWords] = useState(false);
  const [showMeaning, setShowMeaning] = useState(true);
  const [fontSize, setFontSize] = useState<keyof typeof FONT_SIZES>('md');
  const [savedOffline, setSavedOffline] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [distractionFree, setDistractionFree] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - window.innerHeight;
      if (total <= 0) setScrollProgress(0);
      else setScrollProgress(Math.min(100, Math.max(0, (window.scrollY / total) * 100)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Audio / Browser TTS Playback Engine
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeVerseIdx, setActiveVerseIdx] = useState<number>(0);
  const [rate, setRate] = useState(0.95);
  const [repeatTarget, setRepeatTarget] = useState<1 | 3 | 11 | 108>(1);
  const [repeatCount, setRepeatCount] = useState(0);
  const stopFlagRef = useRef(false);

  // Connect to single Global AI Spiritual Companion
  const { openCompanion, setHasBottomAudioPlayer } = useCompanion();
  const activeVerseNumber = scripture?.verses[activeVerseIdx]?.verse_number;
  useCompanionPageContext({
    page: 'reader',
    scriptureSlug: slug,
    scriptureTitle: scripture?.title,
    verseNumber: activeVerseNumber,
  });

  useEffect(() => {
    setHasBottomAudioPlayer(true);
    return () => setHasBottomAudioPlayer(false);
  }, [setHasBottomAudioPlayer]);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // Load persisted reader prefs
  useEffect(() => {
    try {
      const raw = localStorage.getItem('nd_reader_prefs');
      if (raw) {
        const p = JSON.parse(raw) as {
          lang?: AppLanguage;
          showTranslit?: boolean;
          showWords?: boolean;
          showMeaning?: boolean;
          fontSize?: keyof typeof FONT_SIZES;
        };
        if (p.lang) setLang(p.lang);
        if (typeof p.showTranslit === 'boolean') setShowTranslit(p.showTranslit);
        if (typeof p.showWords === 'boolean') setShowWords(p.showWords);
        if (typeof p.showMeaning === 'boolean') setShowMeaning(p.showMeaning);
        if (p.fontSize && p.fontSize in FONT_SIZES) setFontSize(p.fontSize);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        'nd_reader_prefs',
        JSON.stringify({ lang, showTranslit, showWords, showMeaning, fontSize })
      );
    } catch {
      // ignore
    }
  }, [lang, showTranslit, showWords, showMeaning, fontSize]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/scriptures/${slug}`);
        if (res.ok) {
          const data = await res.json();
          setScripture(data.scripture);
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

  const handleBookmark = async (verseNum = 0) => {
    if (!scripture) return;
    await idbPut('bookmarks', {
      id: `${scripture.slug}:${verseNum}`,
      scriptureSlug: scripture.slug,
      title: scripture.title,
      verseNumber: verseNum,
      createdAt: new Date().toISOString(),
    });
    fetch('/api/nitya/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scriptureSlug: scripture.slug, verseNumber: verseNum }),
    }).catch(() => undefined);
    if (verseNum === 0) setBookmarked(true);
    flash(verseNum > 0 ? `Bookmarked verse ${verseNum}` : 'Saved to My Nitya bookmarks');
  };

  const handleCopyVerse = async (v: Verse) => {
    if (!scripture) return;
    const tr = v.translations?.[lang] || v.translations?.en;
    const txt = `${v.original_text}\n\n${tr?.fullMeaning || ''}\n— ${scripture.title} (${v.section_title || `Verse ${v.verse_number}`})`;
    await navigator.clipboard?.writeText(txt).catch(() => undefined);
    flash('Copied verse with attribution');
  };

  const openStudyLens = (v: Verse) => {
    if (!scripture) return;
    setActiveVerseIdx(Math.max(0, scripture.verses.findIndex((item) => item.verse_number === v.verse_number)));
    const targetLangLabel =
      lang === 'hi' ? 'Hindi' : lang === 'sa' ? 'Sanskrit' : lang === 'hinglish' ? 'Hinglish' : 'English';
    openCompanion(
      `Briefly explain the meaning and daily spiritual takeaway of ${scripture.title} (${v.section_title || `verse ${v.verse_number}`}) in simple ${targetLangLabel}.`
    );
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

    // Pass original Devanagari text (NOT IAST Latin) to hi-IN voice for accurate pronunciation!
    const utter = new SpeechSynthesisUtterance(v.original_text);
    utter.rate = rate;
    utter.lang = 'hi-IN';
    utter.onend = () => {
      if (!stopFlagRef.current) speakSequence(startVerseIdx + 1, currentRep);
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

  const audioUrl = scripture.audioAssets?.find((a) => typeof a?.url === 'string' && a.url.startsWith('http'))?.url;

  return (
    <div className={`${distractionFree ? 'max-w-4xl' : 'max-w-3xl'} mx-auto space-y-6 pb-36 lg:pb-28 transition-all duration-200`}>
      {/* Subtle Top Hairline Reading Progress Bar */}
      <div aria-hidden="true" className="fixed top-0 inset-x-0 h-[2px] z-50 bg-transparent pointer-events-none">
        <div
          className="h-full bg-gradient-to-r from-accent-gold via-accent-saffron to-accent-primary transition-[width] duration-150"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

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
      {/* Open-Book Manuscript Title Plate */}
      <header className="max-w-3xl mx-auto text-center py-4 sm:py-8 space-y-5 border-b border-border-subtle">
        <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] uppercase tracking-[0.2em]">
          <span className="text-accent-sandalwood font-medium">
            {scripture.category.replace('_', ' ')}
          </span>
          <span className="text-border-strong">•</span>
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" /> Traditional Verified
          </span>
          <span className="text-border-strong">•</span>
          <span className="text-text-muted">{scripture.original_language} • {scripture.verses.length} verses</span>
        </div>

        <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-text-primary tracking-tight">
          {scripture.title}
        </h1>
        {scripture.subtitle && (
          <p className="devanagari-text text-lg text-accent-sandalwood">{scripture.subtitle}</p>
        )}
        {scripture.summary && (
          <p className="font-serif text-sm sm:text-base text-text-secondary leading-relaxed max-w-2xl mx-auto">
            {scripture.summary}
          </p>
        )}

        {/* Quiet Editorial Action Bar */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-3">
          <button
            type="button"
            onClick={handleSaveOffline}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-subtle text-xs text-text-secondary hover:text-text-primary hover:border-accent-gold transition-colors"
          >
            {savedOffline ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Download className="w-3.5 h-3.5" />}
            {savedOffline ? 'Saved Offline' : 'Save Offline'}
          </button>
          <button
            type="button"
            onClick={() => handleBookmark(0)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-subtle text-xs text-text-secondary hover:text-text-primary hover:border-accent-gold transition-colors"
          >
            <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-accent-primary text-accent-primary' : ''}`} />
            {bookmarked ? 'Saved' : 'Save Prayer'}
          </button>
          <Link
            href={`/cards?slug=${encodeURIComponent(scripture.slug)}&verse=1`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-subtle text-xs text-text-secondary hover:text-text-primary hover:border-accent-gold transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            Verse Card
          </Link>
          <button
            type="button"
            onClick={() => setDistractionFree((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs transition-colors ${
              distractionFree
                ? 'border-accent-primary bg-accent-primary text-parchment'
                : 'border-border-subtle text-text-secondary hover:text-text-primary hover:border-accent-gold'
            }`}
          >
            {distractionFree ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {distractionFree ? 'Standard View' : 'Focus Reading'}
          </button>
        </div>
      </header>

      {/* Licensed Studio Audio Player (when audio_assets URL is configured) */}
      {audioUrl && (
        <div className="max-w-3xl mx-auto border border-accent-gold/40 bg-bg-surface/70 rounded-xl p-4 space-y-2">
          <p className="text-xs font-medium text-text-primary flex items-center gap-1.5">
            <Volume2 className="w-4 h-4 text-accent-gold" /> Authentic Studio Recitation
          </p>
          <audio controls preload="none" src={audioUrl} className="w-full h-10" />
        </div>
      )}

      {/* Minimal Hairline Reading Toolbar */}
      <div className="max-w-3xl mx-auto py-3 border-b border-border-subtle flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border-subtle bg-bg-elevated/80 font-medium">
            <span className="text-text-muted">{dict.reader.meaningLanguage}:</span>
            <select
              aria-label={dict.reader.meaningLanguage}
              value={lang}
              onChange={(e) => setLang(e.target.value as AppLanguage)}
              className="bg-transparent outline-none font-medium text-text-primary cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_META[code].nativeLabel}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setShowTranslit(!showTranslit)}
            className={`px-3 py-1.5 rounded-full border transition-colors ${
              showTranslit ? 'bg-accent-primary text-parchment border-accent-primary' : 'border-border-subtle text-text-secondary'
            }`}
          >
            {dict.reader.transliteration}
          </button>
          <button
            type="button"
            onClick={() => setShowWords(!showWords)}
            className={`px-3 py-1.5 rounded-full border transition-colors ${
              showWords ? 'bg-accent-primary text-parchment border-accent-primary' : 'border-border-subtle text-text-secondary'
            }`}
          >
            {dict.reader.wordByWord}
          </button>
          <button
            type="button"
            onClick={() => setShowMeaning(!showMeaning)}
            className={`px-3 py-1.5 rounded-full border transition-colors ${
              showMeaning ? 'bg-accent-primary text-parchment border-accent-primary' : 'border-border-subtle text-text-secondary'
            }`}
          >
            {dict.reader.meaning}
          </button>
        </div>
        <div className="flex items-center gap-1">
          {(['sm', 'md', 'lg', 'xl'] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setFontSize(sz)}
              className={`px-2 py-1 rounded text-[11px] uppercase transition-colors ${
                fontSize === sz
                  ? 'bg-stone text-parchment font-medium'
                  : 'text-text-muted hover:text-text-primary'
              }`}
            >
              {sz}
            </button>
          ))}
        </div>
      </div>

      {/* Continuous Open-Book Verses */}
      <div className="max-w-3xl mx-auto divide-y divide-border-subtle/80">
        {scripture.verses.map((v, idx) => {
          const active = isPlaying && activeVerseIdx === idx;
          const tr = v.translations?.[lang];
          const availableLangs = SUPPORTED_LANGUAGES.filter((code) => Boolean(v.translations?.[code]?.fullMeaning));
          return (
            <article
              key={v.id}
              id={`verse-${v.verse_number}`}
              className={`py-10 sm:py-12 space-y-5 transition-colors px-2 sm:px-6 -mx-2 sm:-mx-6 ${
                active ? 'bg-accent-gold/10 rounded-xl' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
                <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent-sandalwood">
                  {v.section_title || `Verse ${v.verse_number}`}
                  {v.meter ? ` • ${v.meter}` : ''}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleBookmark(v.verse_number)}
                    aria-label={`Bookmark verse ${v.verse_number}`}
                    className="p-1.5 rounded-full hover:bg-bg-surface text-text-muted hover:text-accent-primary"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyVerse(v)}
                    aria-label={`Copy verse ${v.verse_number}`}
                    className="p-1.5 rounded-full hover:bg-bg-surface text-text-muted hover:text-text-primary"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <Link
                    href={`/cards?slug=${encodeURIComponent(scripture.slug)}&verse=${v.verse_number}`}
                    aria-label={`Create card for verse ${v.verse_number}`}
                    className="p-1.5 rounded-full hover:bg-bg-surface text-text-muted hover:text-text-primary"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => openStudyLens(v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border-subtle text-[11px] text-text-primary hover:border-accent-gold ml-1"
                  >
                    <Compass className="w-3 h-3 text-accent-gold" /> Explain
                  </button>
                </div>
              </div>

              <p className={`devanagari-text whitespace-pre-line text-center text-text-primary ${FONT_SIZES[fontSize]}`}>
                {v.original_text}
              </p>

              {showTranslit && v.transliterations?.IAST && (
                <p className="font-serif italic text-sm sm:text-base text-center whitespace-pre-line text-text-muted">
                  {v.transliterations.IAST}
                </p>
              )}

              {showWords && tr?.wordByWord && tr.wordByWord.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 pt-4 max-w-2xl mx-auto">
                  {tr.wordByWord.map((w, i) => (
                    <div key={i} className="text-xs py-1.5 border-b border-border-subtle/60 flex justify-between gap-2">
                      <span className="font-medium text-text-primary">{w.word}</span>
                      <span className="text-text-secondary text-right">{w.meaning}</span>
                    </div>
                  ))}
                </div>
              )}

              {showMeaning && tr?.fullMeaning ? (
                <div className="pt-4 max-w-2xl mx-auto text-center space-y-1.5">
                  <span className="block text-[10px] uppercase tracking-[0.22em] text-accent-gold">
                    {tr.provenance === 'ai_assisted' ? dict.reader.aiAssistedMeaning : dict.reader.verifiedMeaning}
                  </span>
                  <p className="font-serif text-base sm:text-lg text-text-secondary leading-relaxed">
                    {tr.fullMeaning}
                  </p>
                </div>
              ) : showMeaning ? (
                <div className="pt-4 max-w-2xl mx-auto rounded-xl bg-bg-surface/75 p-4 space-y-2 text-xs text-center">
                  <p className="font-medium text-text-primary">{dict.reader.missingTranslationTitle}</p>
                  <p className="text-text-secondary leading-relaxed">{dict.reader.missingTranslationBody}</p>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    {availableLangs.map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setLang(code)}
                        className="px-2.5 py-1 rounded-full border border-border-subtle bg-bg-elevated hover:border-accent-gold text-text-primary font-medium"
                      >
                        {dict.reader.switchToAvailable}: {LANGUAGE_META[code].nativeLabel}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => openStudyLens(v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-accent-primary/10 border border-accent-primary/30 text-accent-primary font-medium"
                    >
                      <Compass className="w-3 h-3" /> {dict.reader.askAiExplanation}
                    </button>
                  </div>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>

      {/* Scholarly Attribution Colophon */}
      <footer className="max-w-3xl mx-auto border-t border-border-subtle pt-6 text-xs text-text-muted space-y-1 text-center">
        <p><strong className="text-text-primary">Source:</strong> {scripture.source_name || 'Traditional Public Domain Heritage'}</p>
        {scripture.author_or_lineage && <p><strong className="text-text-primary">Lineage:</strong> {scripture.author_or_lineage}</p>}
        <p><strong className="text-text-primary">License:</strong> {scripture.copyright_info}</p>
      </footer>

      {/* Sculptural Temple-Stone Floating Audio Bar */}
      <div className="fixed bottom-20 lg:bottom-5 left-0 right-0 z-30 px-3 sm:px-6 pointer-events-none">
        <div className="max-w-2xl mx-auto pointer-events-auto sanctuary-slab rounded-full px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleAudio}
              aria-label={isPlaying ? 'Pause recitation' : 'Play recitation'}
              className="w-9 h-9 rounded-full bg-[#d4a853] hover:bg-[#e3ba68] text-[#161210] flex items-center justify-center shrink-0 transition-colors"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <div className="text-left">
              <p className="text-xs font-medium text-[#f5efe6]">
                Verse {activeVerseIdx + 1} / {scripture.verses.length}
              </p>
              <p className="text-[10px] text-[#b4a490]">
                Devanagari TTS • Repeat {repeatCount + 1}/{repeatTarget}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[11px]">
            <select
              aria-label="Playback speed"
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              className="px-2 py-1 rounded-full border border-white/15 bg-[#241e19] text-[#f5efe6]"
            >
              <option value={0.75}>0.75×</option>
              <option value={0.95}>1.0×</option>
              <option value={1.25}>1.25×</option>
            </select>
            <Repeat className="w-3.5 h-3.5 text-[#a89885] hidden sm:inline" />
            {([1, 3, 11, 108] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRepeatTarget(r)}
                className={`px-2 py-1 rounded-full border transition-colors ${
                  repeatTarget === r
                    ? 'bg-[#d4a853]/25 border-[#d4a853] text-[#f5efe6] font-medium'
                    : 'border-white/15 text-[#b4a490] hover:text-white'
                }`}
              >
                {r}×
              </button>
            ))}
          </div>
        </div>
      </div>

    </div>
  );
}
