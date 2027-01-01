'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '@/components/i18n/LanguageContext';

export interface CompanionPageContext {
  page: string;
  scriptureSlug?: string;
  scriptureTitle?: string;
  verseNumber?: number;
  mantra?: string;
  beadCount?: number;
  completedMalas?: number;
  panchangDate?: string;
  panchangCity?: string;
  tithi?: string;
  nakshatra?: string;
  pujaSlug?: string;
  pujaTitle?: string;
  selectedCollection?: string;
}

export interface CompanionReference {
  type: 'scripture' | 'panchang' | 'festival' | 'puja' | 'routine';
  title: string;
  href: string;
  subtitle?: string;
}

export interface CompanionMessage {
  role: 'user' | 'assistant';
  content: string;
  references?: CompanionReference[];
}

export interface ConversationSummary {
  id: string;
  title: string;
  last_activity_at: string;
}

interface CompanionContextValue {
  isOpen: boolean;
  openCompanion: (prefill?: string) => void;
  closeCompanion: () => void;
  toggleCompanion: () => void;
  pageContext: CompanionPageContext;
  setPageContext: (ctx: CompanionPageContext) => void;
  hasBottomAudioPlayer: boolean;
  setHasBottomAudioPlayer: (present: boolean) => void;
  messages: CompanionMessage[];
  conversationId: string | undefined;
  conversations: ConversationSummary[];
  loading: boolean;
  draft: string;
  setDraft: (value: string) => void;
  sendMessage: (text: string) => Promise<void>;
  startNewChat: () => void;
  loadConversation: (id: string) => Promise<void>;
  cancelActiveRequest: () => void;
  refreshConversations: () => void;
}

const CompanionContext = createContext<CompanionContextValue | null>(null);

export function CompanionProvider({ children }: { children: React.ReactNode }) {
  const { aiLanguage, dict } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [pageContext, setPageContextState] = useState<CompanionPageContext>({ page: 'home' });
  const [hasBottomAudioPlayer, setHasBottomAudioPlayer] = useState(false);
  const [messages, setMessages] = useState<CompanionMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const refreshConversations = useCallback(() => {
    fetch('/api/ai/conversations', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setConversations(Array.isArray(d.items) ? d.items : []))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    refreshConversations();
  }, [refreshConversations]);

  const setPageContext = useCallback((ctx: CompanionPageContext) => {
    setPageContextState((prev) => {
      if (JSON.stringify(prev) === JSON.stringify(ctx)) return prev;
      return ctx;
    });
  }, []);

  const loadConversation = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/ai/conversations/${id}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setConversationId(id);
      setMessages(
        Array.isArray(data.messages)
          ? data.messages
              .filter((m: { role: string }) => m.role === 'user' || m.role === 'assistant')
              .map((m: { role: 'user' | 'assistant'; content: string }) => ({
                role: m.role,
                content: m.content,
              }))
          : []
      );
    } catch {
      // ignore transient error
    }
  }, []);

  const startNewChat = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setConversationId(undefined);
    setMessages([]);
    setLoading(false);
  }, []);

  const cancelActiveRequest = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const sendMessage = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean || loading) return;

      setMessages((prev) => [...prev, { role: 'user', content: clean }]);
      setDraft('');
      setLoading(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            conversationId,
            message: clean,
            language: aiLanguage,
            pageContext,
            stream: true,
          }),
        });

        if (res.status === 401) {
          setMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              content: dict.companion.sessionExpired,
            },
          ]);
          return;
        }

        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => ({}));
          setMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              content: data.error || dict.companion.unavailableError,
            },
          ]);
          return;
        }

        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = (await res.json()) as {
            conversationId?: string;
            content?: string;
            references?: CompanionReference[];
          };
          if (data.conversationId) setConversationId(data.conversationId);
          setMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              content: data.content || 'I am here to help with verified scriptures, Panchang, and daily routines.',
              references: Array.isArray(data.references) ? data.references : undefined,
            },
          ]);
          refreshConversations();
          return;
        }

        setMessages((prev) => [...prev, { role: 'assistant', content: '' }]);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() || '';
          for (const evt of events) {
            const line = evt.trim();
            if (!line.startsWith('data: ')) continue;
            const raw = line.slice(6);
            if (raw === '[DONE]') continue;
            try {
              const parsed = JSON.parse(raw) as {
                type: string;
                delta?: string;
                conversationId?: string;
                references?: CompanionReference[];
              };
              if (parsed.type === 'text' && parsed.delta) {
                setMessages((prev) => {
                  const next = [...prev];
                  const last = next[next.length - 1];
                  if (last && last.role === 'assistant') {
                    next[next.length - 1] = { ...last, content: last.content + parsed.delta };
                  }
                  return next;
                });
              } else if (parsed.type === 'meta') {
                if (parsed.conversationId) setConversationId(parsed.conversationId);
                if (Array.isArray(parsed.references) && parsed.references.length > 0) {
                  setMessages((prev) => {
                    const next = [...prev];
                    const last = next[next.length - 1];
                    if (last && last.role === 'assistant') {
                      next[next.length - 1] = { ...last, references: parsed.references };
                    }
                    return next;
                  });
                }
              }
            } catch {
              // ignore incomplete SSE chunks
            }
          }
        }
        refreshConversations();
      } catch (err) {
        if ((err as Error).name === 'AbortError') {
          setMessages((prev) => {
            const next = [...prev];
            const last = next[next.length - 1];
            if (last && last.role === 'assistant' && !last.content) {
              next[next.length - 1] = { ...last, content: 'Response stopped.' };
              return next;
            }
            return [...next, { role: 'assistant', content: 'Response stopped.' }];
          });
        } else {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', content: 'Could not connect right now. Please check your internet connection.' },
          ]);
        }
      } finally {
        setLoading(false);
        abortRef.current = null;
      }
    },
    [aiLanguage, conversationId, dict.companion.sessionExpired, dict.companion.unavailableError, loading, pageContext, refreshConversations]
  );

  const openCompanion = useCallback(
    (prefill?: string) => {
      setIsOpen(true);
      if (prefill && prefill.trim()) {
        setDraft(prefill.trim());
        void sendMessage(prefill.trim());
      }
    },
    [sendMessage]
  );

  const closeCompanion = useCallback(() => setIsOpen(false), []);
  const toggleCompanion = useCallback(() => setIsOpen((v) => !v), []);

  const value = useMemo<CompanionContextValue>(
    () => ({
      isOpen,
      openCompanion,
      closeCompanion,
      toggleCompanion,
      pageContext,
      setPageContext,
      hasBottomAudioPlayer,
      setHasBottomAudioPlayer,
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
      refreshConversations,
    }),
    [
      isOpen,
      openCompanion,
      closeCompanion,
      toggleCompanion,
      pageContext,
      setPageContext,
      hasBottomAudioPlayer,
      messages,
      conversationId,
      conversations,
      loading,
      draft,
      sendMessage,
      startNewChat,
      loadConversation,
      cancelActiveRequest,
      refreshConversations,
    ]
  );

  return <CompanionContext.Provider value={value}>{children}</CompanionContext.Provider>;
}

export function useCompanion(): CompanionContextValue {
  const ctx = useContext(CompanionContext);
  if (!ctx) {
    throw new Error('useCompanion must be used within CompanionProvider');
  }
  return ctx;
}

export function useCompanionPageContext(ctx: CompanionPageContext): void {
  const { setPageContext } = useCompanion();
  const serialized = JSON.stringify(ctx);
  useEffect(() => {
    setPageContext(JSON.parse(serialized) as CompanionPageContext);
  }, [serialized, setPageContext]);
}
