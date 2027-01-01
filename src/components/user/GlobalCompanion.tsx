'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Calendar,
  Compass,
  Flame,
  History,
  Maximize2,
  Plus,
  Send,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { useCompanion, type CompanionPageContext, type CompanionReference } from './CompanionContext';
import { useLanguage } from '@/components/i18n/LanguageContext';

export function renderSafeCompanionMarkdown(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;
    const isHeading = /^#{1,3}\s+/.test(trimmed);
    const isBullet = /^[-*•]\s+/.test(trimmed);
    const cleanLine = isHeading
      ? trimmed.replace(/^#{1,3}\s+/, '')
      : isBullet
        ? trimmed.replace(/^[-*•]\s+/, '')
        : line;

    const parts = cleanLine.split(/(\*\*[^*]+\*\*)/g).map((seg, j) => {
      if (seg.startsWith('**') && seg.endsWith('**')) {
        return (
          <strong key={j} className="font-semibold text-text-primary">
            {seg.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={j}>{seg}</React.Fragment>;
    });

    if (isHeading) {
      return (
        <h3 key={i} className="font-display text-base font-semibold pt-1.5 text-text-primary">
          {parts}
        </h3>
      );
    }
    if (isBullet) {
      return (
        <div key={i} className="pl-3 flex gap-2">
          <span className="text-accent-gold shrink-0">•</span>
          <span>{parts}</span>
        </div>
      );
    }
    return (
      <p key={i} className="leading-relaxed">
        {parts}
      </p>
    );
  });
}

export function formatContextLabel(ctx: CompanionPageContext): string {
  if (ctx.page === 'reader' && ctx.scriptureTitle) {
    return ctx.verseNumber ? `${ctx.scriptureTitle} • Verse ${ctx.verseNumber}` : ctx.scriptureTitle;
  }
  if (ctx.page === 'japamala') {
    return ctx.mantra ? `Japamala • ${ctx.mantra}` : 'Japamala Practice';
  }
  if (ctx.page === 'panchang') {
    return ctx.panchangCity ? `Panchang • ${ctx.panchangCity}` : 'Today’s Panchang';
  }
  if (ctx.page === 'puja' && ctx.pujaTitle) {
    return `Puja • ${ctx.pujaTitle}`;
  }
  if (ctx.page === 'nitya') return 'My Nitya Routines';
  if (ctx.page === 'library') return 'Sacred Library';
  if (ctx.page === 'festivals') return 'Festivals & Vrats';
  if (ctx.page === 'cards') return 'Verse Card Studio';
  if (ctx.page === 'settings') return 'Profile & Settings';
  return 'Sanctuary Home';
}

export function getContextSuggestions(ctx: CompanionPageContext): string[] {
  if (ctx.page === 'reader' && ctx.scriptureTitle) {
    const v = ctx.verseNumber ? ` verse ${ctx.verseNumber}` : '';
    return [
      `Explain${v} of ${ctx.scriptureTitle} simply`,
      `What is the daily spiritual reflection from ${ctx.scriptureTitle}?`,
      `Show me ${ctx.scriptureTitle} in Hindi with meaning`,
    ];
  }
  if (ctx.page === 'japamala') {
    return [
      'Share the meaning of the mantra I am chanting',
      'How can I build a calm daily 108-bead routine?',
    ];
  }
  if (ctx.page === 'panchang') {
    return [
      'What spiritual practices suit today’s tithi?',
      'Find upcoming Ekadashi and festivals',
    ];
  }
  if (ctx.page === 'puja' && ctx.pujaTitle) {
    return [
      `Walk me through ${ctx.pujaTitle} preparation simply`,
      'What mantras complement this puja?',
    ];
  }
  return [
    'Show me Hanuman Chalisa in Hindi with meaning',
    'What is today’s Panchang and tithi?',
    'Find upcoming Ekadashi and festivals',
    'Show me Rudrabhishek puja guides',
  ];
}

export function ReferenceChip({ refItem, onNavigate }: { refItem: CompanionReference; onNavigate?: () => void }) {
  const Icon =
    refItem.type === 'panchang' || refItem.type === 'festival'
      ? Calendar
      : refItem.type === 'puja'
        ? Flame
        : BookOpen;
  return (
    <Link
      href={refItem.href}
      onClick={onNavigate}
      className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-border-subtle bg-bg-page hover:border-accent-gold transition-colors text-xs max-w-full"
    >
      <Icon className="w-3.5 h-3.5 text-accent-primary shrink-0" />
      <span className="min-w-0">
        <span className="block font-medium text-text-primary truncate">{refItem.title}</span>
        {refItem.subtitle && <span className="block text-[10px] text-text-muted truncate">{refItem.subtitle}</span>}
      </span>
    </Link>
  );
}

export default function GlobalCompanion() {
  const { dict, t } = useLanguage();
  const pathname = usePathname();
  const {
    isOpen,
    openCompanion,
    closeCompanion,
    pageContext,
    hasBottomAudioPlayer,
    messages,
    conversations,
    loading,
    draft,
    setDraft,
    sendMessage,
    startNewChat,
    loadConversation,
    cancelActiveRequest,
  } = useCompanion();

  const [historyOpen, setHistoryOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [isOpen, messages, loading]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCompanion();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, closeCompanion]);

  // Don't float the trigger over the full-page /companion screen itself
  const isCompanionPage = pathname === '/companion' || pathname.startsWith('/companion/');
  if (isCompanionPage) return null;

  const bottomOffsetClass = hasBottomAudioPlayer
    ? 'bottom-36 lg:bottom-24'
    : 'bottom-20 lg:bottom-6';

  const contextLabel = formatContextLabel(pageContext);
  const suggestions =
    pageContext.page === 'reader' && pageContext.scriptureTitle
      ? [
          pageContext.verseNumber
            ? t('companion.suggestExplainVerse', { title: pageContext.scriptureTitle, verse: pageContext.verseNumber })
            : t('companion.suggestReflection', { title: pageContext.scriptureTitle }),
          t('companion.suggestReflection', { title: pageContext.scriptureTitle }),
        ]
      : pageContext.page === 'japamala'
        ? [dict.companion.suggestMantra, dict.companion.suggestJapaRoutine]
        : pageContext.page === 'panchang'
          ? [dict.companion.suggestTithiPractice, dict.companion.suggestFestivals]
          : pageContext.page === 'puja' && pageContext.pujaTitle
            ? [t('companion.suggestPujaPrep', { title: pageContext.pujaTitle }), dict.companion.suggestPujaMantras]
            : [
                dict.companion.suggestChalisa,
                dict.companion.suggestPanchang,
                dict.companion.suggestFestivals,
                dict.companion.suggestPuja,
              ];

  return (
    <>
      {/* Floating Sanctuary Trigger */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => openCompanion()}
          aria-label="Open AI Spiritual Companion"
          className={`fixed right-4 sm:right-6 z-40 ${bottomOffsetClass} inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-accent-primary hover:bg-accent-primary-hover text-parchment shadow-md border border-accent-gold/40 transition-all text-sm font-medium min-h-[44px]`}
        >
          <Sparkles className="w-4 h-4 text-accent-gold shrink-0" />
          <span className="hidden sm:inline">{dict.companion.floatingLabel}</span>
        </button>
      )}

      {/* Slide-over Global Companion Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={dict.companion.title}>
          <div className="fixed inset-0 bg-stone/40 backdrop-blur-[1px]" onClick={closeCompanion} />
          <aside className="relative z-10 w-full sm:w-[440px] max-w-[100vw] h-[100dvh] bg-bg-elevated border-l border-border-subtle shadow-2xl flex flex-col">
            {/* Drawer Header */}
            <header className="shrink-0 px-4 py-3 border-b border-border-subtle bg-bg-surface/90 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-accent-primary shrink-0" />
                  <h2 className="font-display text-lg font-semibold text-text-primary truncate">
                    {dict.companion.drawerTitle}
                  </h2>
                </div>
                <p className="text-[11px] text-text-muted truncate" title={contextLabel}>
                  {dict.companion.contextPrefix}: {contextLabel}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={startNewChat}
                  aria-label="Start new conversation"
                  title="New chat"
                  className="p-2 rounded-full hover:bg-bg-elevated text-text-secondary"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryOpen((v) => !v)}
                  aria-label="Toggle conversation history"
                  title="Past conversations"
                  className="p-2 rounded-full hover:bg-bg-elevated text-text-secondary"
                >
                  <History className="w-4 h-4" />
                </button>
                <Link
                  href="/companion"
                  onClick={closeCompanion}
                  aria-label="Open full-page companion"
                  title="Open full view"
                  className="p-2 rounded-full hover:bg-bg-elevated text-text-secondary"
                >
                  <Maximize2 className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={closeCompanion}
                  aria-label="Close companion"
                  className="p-2 rounded-full hover:bg-bg-elevated text-text-secondary"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Optional History Panel */}
            {historyOpen && (
              <div className="shrink-0 max-h-48 overflow-y-auto border-b border-border-subtle bg-bg-page p-2.5 space-y-1">
                {conversations.length === 0 ? (
                  <p className="text-xs text-text-muted px-2 py-1.5">No saved conversations yet.</p>
                ) : (
                  conversations.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        void loadConversation(c.id);
                        setHistoryOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-bg-surface text-xs flex items-center justify-between gap-2"
                    >
                      <span className="truncate font-medium text-text-primary">{c.title}</span>
                      <span className="text-[10px] text-text-muted shrink-0">
                        {new Date(c.last_activity_at).toLocaleDateString()}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}

            {/* Transcript */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.length === 0 ? (
                <div className="py-6 space-y-4 text-center">
                  <div className="w-11 h-11 rounded-full border border-accent-gold/40 bg-bg-surface mx-auto flex items-center justify-center text-accent-primary">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="font-display text-xl text-text-primary">{dict.companion.greeting}</p>
                    <p className="text-xs text-text-secondary leading-relaxed max-w-xs mx-auto">
                      {dict.companion.emptyPrompt}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 text-left">
                    {suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void sendMessage(s)}
                        className="px-3.5 py-2.5 rounded-xl border border-border-subtle bg-bg-surface hover:border-accent-gold text-xs text-text-primary transition-colors text-left"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div key={idx} className={`flex flex-col gap-2 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm space-y-1 ${
                        m.role === 'user'
                          ? 'bg-accent-primary text-parchment'
                          : 'bg-bg-surface border border-border-subtle text-text-primary'
                      }`}
                    >
                      {m.role === 'assistant'
                        ? renderSafeCompanionMarkdown(m.content || (loading ? '…' : ''))
                        : m.content}
                    </div>
                    {m.references && m.references.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 max-w-[92%]">
                        {m.references.map((r, ri) => (
                          <ReferenceChip key={ri} refItem={r} onNavigate={closeCompanion} />
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
              {loading && (
                <div className="text-xs text-text-muted italic px-1">{dict.companion.preparing}</div>
              )}
            </div>

            {/* Keyboard-safe Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(draft);
              }}
              className="shrink-0 p-3 border-t border-border-subtle bg-bg-surface/90 flex gap-2"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={dict.companion.inputPlaceholder}
                aria-label={dict.companion.title}
                className="flex-1 min-w-0 h-11 px-3.5 rounded-xl border border-border-subtle bg-bg-elevated text-sm text-text-primary"
              />
              {loading ? (
                <button
                  type="button"
                  onClick={cancelActiveRequest}
                  aria-label="Stop response"
                  className="h-11 px-3.5 rounded-xl bg-stone text-parchment inline-flex items-center justify-center shrink-0"
                >
                  <Square className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  aria-label="Send message"
                  className="h-11 px-3.5 rounded-xl bg-accent-primary hover:bg-accent-primary-hover text-parchment inline-flex items-center justify-center shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
