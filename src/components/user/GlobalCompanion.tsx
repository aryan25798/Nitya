'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  Flame,
  History,
  Maximize2,
  Plus,
  Send,
  Square,
  X,
} from 'lucide-react';
import GlowingDiyaIcon from '@/components/ui/GlowingDiyaIcon';
import { useCompanion, type CompanionPageContext, type CompanionReference } from './CompanionContext';
import { useLanguage } from '@/components/i18n/LanguageContext';

export function renderSafeCompanionMarkdown(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-1.5" />;
    const isHeading = /^#{1,3}\s+/.test(trimmed);
    const isBullet = /^[-*•]\s+/.test(trimmed);
    const isNumbered = /^\d+\.\s+/.test(trimmed);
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
        <div key={i} className="pl-3 flex gap-2 leading-relaxed">
          <span className="text-accent-gold shrink-0">•</span>
          <span className="min-w-0">{parts}</span>
        </div>
      );
    }
    if (isNumbered) {
      return (
        <p key={i} className="leading-relaxed pt-0.5">
          {parts}
        </p>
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

export function ReferenceChip({
  refItem,
  onNavigate,
}: {
  refItem: CompanionReference;
  onNavigate?: () => void;
}) {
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
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border-subtle bg-bg-page hover:border-accent-gold transition-colors text-xs max-w-full"
    >
      <Icon className="w-3.5 h-3.5 text-accent-primary shrink-0" />
      <span className="min-w-0">
        <span className="block font-medium text-text-primary truncate">{refItem.title}</span>
        {refItem.subtitle && (
          <span className="block text-[10px] text-text-muted truncate">{refItem.subtitle}</span>
        )}
      </span>
    </Link>
  );
}

export function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1 py-1" aria-label="Preparing response">
      <span className="w-1.5 h-1.5 rounded-full bg-accent-gold companion-dot" />
      <span
        className="w-1.5 h-1.5 rounded-full bg-accent-gold companion-dot"
        style={{ animationDelay: '0.18s' }}
      />
      <span
        className="w-1.5 h-1.5 rounded-full bg-accent-gold companion-dot"
        style={{ animationDelay: '0.36s' }}
      />
    </span>
  );
}

export default function GlobalCompanion() {
  const { dict, t } = useLanguage();
  const pathname = usePathname();
  const {
    isOpen,
    openCompanion,
    closeCompanion,
    toggleCompanion,
    pageContext,
    hasBottomAudioPlayer,
    messages,
    conversationId,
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
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen && messages.length > 0 && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    } else if (isOpen && messages.length === 0 && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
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

  // Never float the popup trigger over the full-page /companion app itself
  const isCompanionPage = pathname === '/companion' || pathname.startsWith('/companion/');
  if (isCompanionPage) return null;

  const fabBottomClass = hasBottomAudioPlayer
    ? 'bottom-[calc(11rem+env(safe-area-inset-bottom,0px))] lg:bottom-24'
    : 'bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-6';

  const popupBottomClass = hasBottomAudioPlayer
    ? 'sm:bottom-[216px] lg:bottom-[164px]'
    : 'sm:bottom-[92px] lg:bottom-[88px]';

  const contextLabel = formatContextLabel(pageContext);
  const suggestions =
    pageContext.page === 'reader' && pageContext.scriptureTitle
      ? [
          pageContext.verseNumber
            ? t('companion.suggestExplainVerse', {
                title: pageContext.scriptureTitle,
                verse: pageContext.verseNumber,
              })
            : t('companion.suggestReflection', { title: pageContext.scriptureTitle }),
          t('companion.suggestReflection', { title: pageContext.scriptureTitle }),
        ]
      : pageContext.page === 'japamala'
        ? [dict.companion.suggestMantra, dict.companion.suggestJapaRoutine]
        : pageContext.page === 'panchang'
          ? [dict.companion.suggestTithiPractice, dict.companion.suggestFestivals]
          : pageContext.page === 'puja' && pageContext.pujaTitle
            ? [
                t('companion.suggestPujaPrep', { title: pageContext.pujaTitle }),
                dict.companion.suggestPujaMantras,
              ]
            : [
                dict.companion.suggestChalisa,
                dict.companion.suggestPanchang,
                dict.companion.suggestFestivals,
                dict.companion.suggestPuja,
              ];

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBtn(distance > 120);
  };

  const scrollToBottom = () => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  };

  const handleCopy = (content: string, idx: number) => {
    if (!navigator.clipboard) return;
    navigator.clipboard
      .writeText(content)
      .then(() => {
        setCopiedIdx(idx);
        setTimeout(() => setCopiedIdx(null), 1800);
      })
      .catch(() => undefined);
  };

  return (
    <>
      {/* Non-blocking Floating Popup Chatbot (sm+) / Full-Screen Sheet (< sm) */}
      {isOpen && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label={dict.companion.title}
          className={`fixed z-50 flex flex-col overflow-hidden bg-bg-elevated inset-0 w-full h-[100dvh] sm:inset-auto sm:right-6 ${popupBottomClass} sm:w-[min(395px,calc(100vw-2.5rem))] ${
            hasBottomAudioPlayer
              ? 'sm:h-[min(520px,calc(100dvh-248px))]'
              : 'sm:h-[min(540px,calc(100dvh-172px))]'
          } sm:rounded-2xl sm:border sm:border-border-strong/80 sm:shadow-[0_24px_70px_-15px_rgba(20,14,10,0.42)] sanctuary-enter`}
        >
          {/* Temple Stone Dark Chatbot Header */}
          <header className="shrink-0 px-3.5 py-2.5 safe-top bg-[#1a1410] text-[#f5efe6] flex items-center justify-between gap-2 border-b border-[#d4a853]/25">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#241b15] border border-[#d4a853]/40 flex items-center justify-center shrink-0">
                <GlowingDiyaIcon size={22} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="font-display text-lg font-semibold leading-tight text-[#f5efe6] truncate">
                    {dict.companion.drawerTitle}
                  </h2>
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"
                    title="Ready"
                  />
                </div>
                <p className="text-[10px] text-[#c7b69f] truncate" title={contextLabel}>
                  {dict.companion.contextPrefix}: {contextLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={startNewChat}
                aria-label="Start new conversation"
                title="New chat"
                className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 p-2 rounded-lg text-[#d6c7b4] hover:text-white hover:bg-white/10 transition-colors flex items-center justify-center"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setHistoryOpen((v) => !v)}
                aria-label="Toggle conversation history"
                title="Past conversations"
                className={`min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 p-2 rounded-lg transition-colors flex items-center justify-center ${
                  historyOpen
                    ? 'bg-[#d4a853]/25 text-[#f5efe6]'
                    : 'text-[#d6c7b4] hover:text-white hover:bg-white/10'
                }`}
              >
                <History className="w-4 h-4" />
              </button>
              <Link
                href="/companion"
                onClick={closeCompanion}
                aria-label="Open full-page companion"
                title="Expand to full page"
                className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 p-2 rounded-lg text-[#d6c7b4] hover:text-white hover:bg-white/10 transition-colors flex items-center justify-center"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={closeCompanion}
                aria-label="Close companion"
                title="Close"
                className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 p-2 rounded-lg text-[#d6c7b4] hover:text-white hover:bg-white/10 transition-colors flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Optional History Drawer */}
          {historyOpen && (
            <div className="shrink-0 max-h-48 overflow-y-auto companion-scroll border-b border-border-subtle bg-bg-page p-2 space-y-1">
              {conversations.length === 0 ? (
                <p className="text-xs text-text-muted px-2 py-2">No saved conversations yet.</p>
              ) : (
                conversations.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      void loadConversation(c.id);
                      setHistoryOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 transition-colors ${
                      c.id === conversationId
                        ? 'bg-bg-surface text-text-primary font-medium'
                        : 'hover:bg-bg-surface/70 text-text-secondary'
                    }`}
                  >
                    <span className="truncate">{c.title}</span>
                    <span className="text-[10px] text-text-muted shrink-0 font-mono">
                      {new Date(c.last_activity_at).toLocaleDateString()}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}

          {/* Transcript Stream */}
          <div className="relative flex-1 min-h-0">
            <div
              ref={scrollRef}
              onScroll={handleScroll}
              className="h-full overflow-y-auto companion-scroll p-4 space-y-4"
            >
              {messages.length === 0 ? (
                <div className="py-3 space-y-3 text-center">
                  <div className="w-12 h-12 rounded-full border border-[#d4a853]/45 bg-[#1a1410] shadow-[0_6px_22px_rgba(224,132,46,0.28)] mx-auto flex items-center justify-center">
                    <GlowingDiyaIcon size={30} />
                  </div>
                  <div className="space-y-0.5">
                    <p className="font-display text-2xl text-text-primary leading-tight">
                      {dict.companion.greeting}
                    </p>
                    <p className="text-xs text-text-secondary leading-relaxed max-w-xs mx-auto">
                      {dict.companion.emptyPrompt}
                    </p>
                  </div>
                  <div className="flex flex-col gap-1.5 text-left pt-0.5">
                    {suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void sendMessage(s)}
                        className="px-3.5 py-2.5 min-h-[44px] rounded-xl border border-border-subtle bg-bg-page hover:border-accent-gold text-xs text-text-primary transition-colors text-left"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex flex-col gap-1.5 ${
                      m.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    {m.role === 'user' ? (
                      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-accent-primary text-parchment px-3.5 py-2 text-sm leading-relaxed">
                        {m.content}
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 max-w-[94%]">
                        <div className="w-7 h-7 rounded-full bg-[#1a1410] border border-[#d4a853]/35 flex items-center justify-center shrink-0 mt-0.5">
                          <GlowingDiyaIcon size={18} />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="rounded-2xl rounded-bl-sm border border-border-subtle/80 bg-bg-surface/65 px-3.5 py-2.5 text-[13.5px] text-text-primary space-y-1">
                            {m.content
                              ? renderSafeCompanionMarkdown(m.content)
                              : loading
                                ? <TypingDots />
                                : null}
                          </div>
                          {m.content && (
                            <div className="flex items-center gap-2 pl-1">
                              <button
                                type="button"
                                onClick={() => handleCopy(m.content, idx)}
                                aria-label="Copy response"
                                className="inline-flex items-center gap-1 text-[10px] text-text-muted hover:text-text-primary transition-colors"
                              >
                                {copiedIdx === idx ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-600" /> Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" /> Copy
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    {m.references && m.references.length > 0 && (
                      <div className="pl-9 flex flex-wrap gap-1.5 max-w-[95%]">
                        {m.references.map((r, ri) => (
                          <ReferenceChip key={ri} refItem={r} onNavigate={closeCompanion} />
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
              {loading && messages[messages.length - 1]?.role === 'user' && (
                <div className="flex items-start gap-2">
                  <div className="w-7 h-7 rounded-full bg-[#1a1410] border border-[#d4a853]/35 flex items-center justify-center shrink-0">
                    <GlowingDiyaIcon size={18} />
                  </div>
                  <div className="rounded-2xl rounded-bl-sm border border-border-subtle/80 bg-bg-surface/65 px-3.5 py-2">
                    <TypingDots />
                  </div>
                </div>
              )}
            </div>

            {showScrollBtn && (
              <button
                type="button"
                onClick={scrollToBottom}
                aria-label="Scroll to latest message"
                className="absolute bottom-3 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full border border-border-strong bg-bg-elevated shadow-md flex items-center justify-center text-text-secondary hover:text-text-primary"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Docked Modern Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(draft);
            }}
            className="shrink-0 p-3 safe-bottom border-t border-border-subtle bg-bg-elevated"
          >
            <div className="flex items-center gap-2 rounded-2xl border border-border-strong/75 bg-bg-page focus-within:border-accent-primary pl-3.5 pr-1.5 py-1.5 transition-colors">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={dict.companion.inputPlaceholder}
                aria-label={dict.companion.title}
                className="flex-1 min-w-0 h-10 bg-transparent text-base sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
              />
              {loading ? (
                <button
                  type="button"
                  onClick={cancelActiveRequest}
                  aria-label="Stop response"
                  className="w-10 h-10 rounded-xl bg-stone text-parchment inline-flex items-center justify-center shrink-0"
                >
                  <Square className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="submit"
                  aria-label="Send message"
                  className="w-10 h-10 rounded-xl bg-accent-primary hover:bg-accent-primary-hover text-parchment inline-flex items-center justify-center shrink-0 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      {/* Floating Pure Circular Glowing 3D Diya Toggle Button */}
      <button
        type="button"
        onClick={isOpen ? toggleCompanion : () => openCompanion()}
        aria-label={isOpen ? 'Close companion popup' : 'Open AI Spiritual Companion'}
        title={isOpen ? 'Close' : dict.companion.floatingLabel}
        className={`fixed right-3.5 sm:right-6 z-40 ${fabBottomClass} ${
          isOpen ? 'hidden sm:flex' : 'flex'
        } items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#1a1410] hover:bg-[#261d17] border border-[#d4a853]/55 hover:border-[#e6be6c] shadow-[0_0_28px_rgba(232,138,44,0.48),0_10px_28px_-8px_rgba(0,0,0,0.65)] hover:scale-105 active:scale-95 transition-all`}
      >
        {isOpen ? (
          <X className="w-5 h-5 text-[#f5efe6]" />
        ) : (
          <GlowingDiyaIcon size={34} className="w-8 h-8 sm:w-9 sm:h-9" />
        )}
      </button>
    </>
  );
}
