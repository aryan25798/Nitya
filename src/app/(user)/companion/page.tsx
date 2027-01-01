'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Compass, History, Plus, Send, Sparkles, Square } from 'lucide-react';
import { useCompanion, useCompanionPageContext } from '@/components/user/CompanionContext';
import { ReferenceChip, renderSafeCompanionMarkdown } from '@/components/user/GlobalCompanion';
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
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-5 min-h-[72vh]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">{dict.companion.eyebrow}</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold flex items-center gap-2.5">
            <Compass className="w-7 h-7 text-accent-gold" />
            {dict.companion.title}
          </h1>
          <p className="text-sm text-text-secondary">
            {dict.companion.subtitle}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={startNewChat}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-border-subtle bg-bg-elevated text-xs hover:border-accent-gold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> {dict.companion.newChat}
          </button>
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-border-subtle bg-bg-elevated text-xs hover:border-accent-gold transition-colors"
          >
            <History className="w-3.5 h-3.5" /> {dict.companion.history} ({conversations.length})
          </button>
        </div>
      </div>

      {historyOpen && (
        <div className="rounded-xl border border-border-subtle bg-bg-surface p-3 space-y-1.5 max-h-52 overflow-y-auto">
          {conversations.length === 0 ? (
            <p className="text-xs text-text-muted px-2 py-1">No saved conversations yet. Start a conversation below.</p>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  void loadConversation(c.id);
                  setHistoryOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-bg-elevated text-xs flex justify-between gap-2 transition-colors"
              >
                <span className="truncate font-medium text-text-primary">{c.title}</span>
                <span className="text-text-muted shrink-0">{new Date(c.last_activity_at).toLocaleDateString()}</span>
              </button>
            ))
          )}
        </div>
      )}

      {/* Chat Transcript */}
      <div
        ref={scrollRef}
        className="flex-1 rounded-2xl border border-border-subtle bg-bg-elevated p-4 sm:p-6 space-y-4 overflow-y-auto max-h-[58vh]"
      >
        {messages.length === 0 ? (
          <div className="py-12 text-center space-y-5">
            <div className="w-12 h-12 rounded-full border border-accent-gold/40 bg-bg-surface mx-auto flex items-center justify-center text-accent-primary">
              <Sparkles className="w-5 h-5" />
            </div>
            <p className="font-serif text-base text-text-secondary max-w-md mx-auto">
              Ask for authentic scriptures with meaning, today’s Panchang, a personalized Nitya routine, or gentle verse reflections.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void sendMessage(s)}
                  className="px-4 py-2 rounded-full border border-border-subtle bg-bg-surface text-xs hover:border-accent-gold transition-colors"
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
                className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-1 ${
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
                <div className="max-w-[92%] sm:max-w-[85%] flex flex-wrap gap-2">
                  {m.references.map((refItem, ri) => (
                    <ReferenceChip key={ri} refItem={refItem} />
                  ))}
                </div>
              )}
            </div>
          ))
        )}
        {loading && <div className="text-xs text-text-muted italic">{dict.companion.preparing}</div>}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(draft);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={dict.companion.fullInputPlaceholder}
          aria-label={dict.companion.title}
          className="flex-1 min-w-0 h-12 px-4 rounded-xl border border-border-subtle bg-bg-elevated text-sm"
        />
        {loading ? (
          <button
            type="button"
            onClick={cancelActiveRequest}
            aria-label={dict.common.stop}
            className="h-12 px-4 rounded-xl bg-stone text-parchment inline-flex items-center gap-1.5 text-sm shrink-0"
          >
            <Square className="w-4 h-4" /> {dict.common.stop}
          </button>
        ) : (
          <button
            type="submit"
            className="h-12 px-5 rounded-xl bg-accent-primary hover:bg-accent-primary-hover text-parchment inline-flex items-center gap-1.5 text-sm font-medium shrink-0"
          >
            <Send className="w-4 h-4" /> {dict.common.send}
          </button>
        )}
      </form>
    </div>
  );
}
