'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  MessageSquare,
  PanelLeft,
  Plus,
  Search,
  Send,
  Square,
  SquarePen,
  X,
} from 'lucide-react';
import GlowingDiyaIcon from '@/components/ui/GlowingDiyaIcon';
import { useCompanion, useCompanionPageContext } from '@/components/user/CompanionContext';
import {
  ReferenceChip,
  TypingDots,
  renderSafeCompanionMarkdown,
} from '@/components/user/GlobalCompanion';
import { useLanguage } from '@/components/i18n/LanguageContext';

export default function CompanionPage() {
  const { dict } = useLanguage();
  useCompanionPageContext({ page: 'companion' });
  const SUGGESTIONS = [
    dict.companion.suggestChalisa,
    dict.companion.suggestPanchang,
    dict.companion.suggestFestivals,
    dict.companion.suggestPuja,
  ];

  const {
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

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [convSearch, setConvSearch] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const activeTitle = useMemo(() => {
    if (!conversationId) return dict.companion.title;
    return conversations.find((c) => c.id === conversationId)?.title || dict.companion.title;
  }, [conversationId, conversations, dict.companion.title]);

  const { todayConvs, previousConvs, totalFiltered } = useMemo(() => {
    const q = convSearch.trim().toLowerCase();
    const list = q ? conversations.filter((c) => c.title.toLowerCase().includes(q)) : conversations;
    const todayStr = new Date().toISOString().slice(0, 10);
    const t: typeof list = [];
    const p: typeof list = [];
    for (const c of list) {
      if ((c.last_activity_at || '').slice(0, 10) === todayStr) t.push(c);
      else p.push(c);
    }
    return { todayConvs: t, previousConvs: p, totalFiltered: list.length };
  }, [conversations, convSearch]);

  useEffect(() => {
    if (messages.length > 0 && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    } else if (messages.length === 0 && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [messages, loading]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBtn(distance > 140);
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

  const renderConvGroup = (label: string, list: typeof conversations, isMobile: boolean) => {
    if (list.length === 0) return null;
    return (
      <div className="space-y-0.5">
        <p className="px-2.5 pt-2 pb-1 text-[10px] uppercase tracking-[0.18em] text-text-muted font-medium">
          {label}
        </p>
        {list.map((c) => {
          const active = c.id === conversationId;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                void loadConversation(c.id);
                if (isMobile) setMobileDrawerOpen(false);
              }}
              className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center gap-2.5 transition-colors ${
                active
                  ? 'bg-bg-elevated text-text-primary font-medium border border-border-subtle/80'
                  : 'border border-transparent text-text-secondary hover:bg-bg-elevated/60 hover:text-text-primary'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0 text-accent-sandalwood" />
              <span className="truncate flex-1">{c.title}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-bg-surface/60 border-r border-border-subtle">
      {/* Clean Claude / ChatGPT-style New Chat Bar */}
      <div className="p-3 space-y-2.5 border-b border-border-subtle/75 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              startNewChat();
              if (isMobile) setMobileDrawerOpen(false);
            }}
            className="flex-1 h-9 px-3 rounded-lg border border-border-strong/80 bg-bg-elevated hover:border-accent-primary text-text-primary text-xs font-medium inline-flex items-center justify-between transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <SquarePen className="w-3.5 h-3.5 text-accent-primary" />
              {dict.companion.newChat}
            </span>
            <Plus className="w-3.5 h-3.5 text-text-muted" />
          </button>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Close history"
              className="w-9 h-9 rounded-lg border border-border-subtle bg-bg-elevated flex items-center justify-center text-text-secondary"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={convSearch}
            onChange={(e) => setConvSearch(e.target.value)}
            placeholder="Search chats…"
            aria-label="Search conversations"
            className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-bg-page border border-border-subtle focus:border-accent-gold text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
          />
        </div>
      </div>

      {/* Grouped Conversation History */}
      <div className="flex-1 overflow-y-auto companion-scroll px-2 py-1.5 space-y-2">
        {totalFiltered === 0 ? (
          <p className="text-xs text-text-muted px-2.5 py-4 leading-relaxed">
            No matching conversations yet. Start a new chat to save your reflections.
          </p>
        ) : (
          <>
            {renderConvGroup('Today', todayConvs, isMobile)}
            {renderConvGroup('Previous', previousConvs, isMobile)}
          </>
        )}
      </div>

      {/* Pinned Quick Topics */}
      <div className="p-3 border-t border-border-subtle/75 shrink-0 space-y-1.5">
        <p className="px-0.5 text-[10px] uppercase tracking-[0.2em] text-text-muted font-medium">
          Quick Topics
        </p>
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: 'Hanuman Chalisa', q: dict.companion.suggestChalisa },
            { label: 'Panchang', q: dict.companion.suggestPanchang },
            { label: 'Ekadashi', q: dict.companion.suggestFestivals },
          ].map((topic) => (
            <button
              key={topic.label}
              type="button"
              onClick={() => {
                void sendMessage(topic.q);
                if (isMobile) setMobileDrawerOpen(false);
              }}
              className="px-2.5 py-1 rounded-full border border-border-subtle bg-bg-page hover:border-accent-gold text-[11px] text-text-secondary hover:text-text-primary transition-colors"
            >
              {topic.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-full w-full flex overflow-hidden bg-bg-page relative">
      {/* Desktop Persistent History Sidebar */}
      {sidebarOpen && (
        <aside className="hidden lg:block w-64 xl:w-72 shrink-0 h-full">
          {sidebarContent(false)}
        </aside>
      )}

      {/* Mobile / Tablet Slide-Over History Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#120e0b]/55 backdrop-blur-[1px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[85vw] h-full bg-bg-page shadow-panel">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Full-Viewport Chat Column */}
      <div className="flex-1 min-w-0 h-full flex flex-col relative">
        {/* Slim Chat Topbar — Zero Duplicate New Chat when Sidebar Open */}
        <header className="shrink-0 h-12 px-3 sm:px-5 border-b border-border-subtle/80 bg-bg-page/95 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle chat sidebar"
              title="Toggle history sidebar"
              className="hidden lg:inline-flex p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-surface transition-colors"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open chat history"
              className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-surface transition-colors"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
            <div className="w-6 h-6 rounded-full bg-[#1a1410] border border-[#d4a853]/40 flex items-center justify-center shrink-0">
              <GlowingDiyaIcon size={16} />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <p className="text-sm font-medium text-text-primary truncate">{activeTitle}</p>
              <span className="hidden md:inline-block text-[10px] text-emerald-700 dark:text-emerald-400 border border-emerald-700/25 bg-emerald-700/10 rounded-full px-2 py-0.5 whitespace-nowrap">
                Verified Archive
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={startNewChat}
            className={`${
              sidebarOpen ? 'lg:hidden' : 'inline-flex'
            } inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-border-subtle hover:border-accent-gold text-xs text-text-secondary hover:text-text-primary transition-colors shrink-0`}
          >
            <SquarePen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{dict.companion.newChat}</span>
          </button>
        </header>

        {/* Single Centered Scroll Stream — Zero Double Scrollbars */}
        <div className="relative flex-1 min-h-0">
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="h-full overflow-y-auto companion-scroll px-4 sm:px-6 py-4 sm:py-6"
          >
            {messages.length === 0 ? (
              <div className="max-w-2xl mx-auto min-h-full flex flex-col items-center justify-center text-center gap-4 sm:gap-5 py-2">
                <div className="w-14 h-14 rounded-full bg-[#1a1410] border border-[#d4a853]/50 shadow-[0_0_28px_rgba(232,138,44,0.34)] flex items-center justify-center shrink-0">
                  <GlowingDiyaIcon size={36} />
                </div>
                <div className="space-y-1.5 max-w-lg">
                  <h1 className="font-display text-3xl sm:text-4xl font-semibold text-text-primary leading-tight">
                    {dict.companion.title}
                  </h1>
                  <p className="font-serif text-sm text-text-secondary leading-relaxed">
                    {dict.companion.subtitle}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left pt-1">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void sendMessage(s)}
                      className="px-3.5 py-2.5 rounded-xl border border-border-subtle bg-bg-elevated hover:border-accent-gold text-xs sm:text-[13px] text-text-primary transition-colors text-left"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="max-w-3xl mx-auto space-y-6">
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex flex-col gap-2 ${
                      m.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    {m.role === 'user' ? (
                      <div className="max-w-[88%] sm:max-w-[75%] rounded-2xl rounded-br-sm bg-accent-primary text-parchment px-4 py-2.5 text-sm leading-relaxed">
                        {m.content}
                      </div>
                    ) : (
                      <div className="flex items-start gap-3 w-full max-w-full">
                        <div className="w-8 h-8 rounded-full bg-[#1a1410] border border-[#d4a853]/40 flex items-center justify-center shrink-0 mt-0.5">
                          <GlowingDiyaIcon size={20} />
                        </div>
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="text-sm sm:text-[15px] text-text-primary leading-relaxed space-y-1.5 pt-0.5">
                            {m.content
                              ? renderSafeCompanionMarkdown(m.content)
                              : loading
                                ? <TypingDots />
                                : null}
                          </div>
                          {m.content && (
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => handleCopy(m.content, idx)}
                                aria-label="Copy response"
                                className="inline-flex items-center gap-1 text-[11px] text-text-muted hover:text-text-primary transition-colors"
                              >
                                {copiedIdx === idx ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" /> Copy
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    {m.references && m.references.length > 0 && (
                      <div className="pl-11 flex flex-wrap gap-2 max-w-full">
                        {m.references.map((refItem, ri) => (
                          <ReferenceChip key={ri} refItem={refItem} />
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {loading && messages[messages.length - 1]?.role === 'user' && (
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#1a1410] border border-[#d4a853]/40 flex items-center justify-center shrink-0">
                      <GlowingDiyaIcon size={20} />
                    </div>
                    <div className="pt-2">
                      <TypingDots />
                    </div>
                  </div>
                )}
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

        {/* Always-Visible Pinned Bottom Composer */}
        <div className="shrink-0 border-t border-border-subtle/75 bg-bg-page/95 px-3 sm:px-6 py-2.5 sm:py-3 safe-bottom">
          <div className="max-w-3xl mx-auto space-y-1">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(draft);
              }}
              className="flex items-center gap-2 rounded-2xl border border-border-strong/80 bg-bg-elevated focus-within:border-accent-primary shadow-sanctuary pl-4 pr-1.5 py-1 transition-colors"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={dict.companion.fullInputPlaceholder}
                aria-label={dict.companion.title}
                className="flex-1 min-w-0 h-11 bg-transparent text-base sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
              />
              {loading ? (
                <button
                  type="button"
                  onClick={cancelActiveRequest}
                  aria-label={dict.common.stop}
                  className="h-10 px-3.5 rounded-xl bg-stone text-parchment inline-flex items-center gap-1.5 text-xs font-medium shrink-0"
                >
                  <Square className="w-3.5 h-3.5" /> {dict.common.stop}
                </button>
              ) : (
                <button
                  type="submit"
                  aria-label="Send message"
                  className="h-10 w-10 rounded-xl bg-accent-primary hover:bg-accent-primary-hover text-parchment inline-flex items-center justify-center shrink-0 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </form>
            <p className="text-[10px] text-center text-text-muted">
              Grounded in NityaDham’s verified scripture archive &amp; Panchang. Original verses are never fabricated.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
