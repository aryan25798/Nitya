'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Calendar, Compass, Flame, History, Plus, Send, Square, Wrench } from 'lucide-react';

interface ToolResult {
  toolName: string;
  status: string;
  data?: unknown;
  error?: string;
}

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
  provider?: string;
  model?: string;
  toolResults?: ToolResult[];
}

interface ConvSummary {
  id: string;
  title: string;
  last_activity_at: string;
}

const SUGGESTIONS = [
  'Find Hanuman Chalisa in Hindi with meaning',
  'What is today’s Panchang and tithi?',
  'Find upcoming Ekadashi and festivals',
  'Show me Rudrabhishek puja guides',
];

function renderSafeMarkdown(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;
    const parts = line.split(/(\*\*[^*]+\*\*)/g).map((seg, j) => {
      if (seg.startsWith('**') && seg.endsWith('**')) {
        return <strong key={j}>{seg.slice(2, -2)}</strong>;
      }
      return <React.Fragment key={j}>{seg}</React.Fragment>;
    });
    if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
      return <h3 key={i} className="font-display text-base font-semibold pt-1">{trimmed.replace(/^#{2,3}\s+/, '')}</h3>;
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      return <div key={i} className="pl-3">• {parts}</div>;
    }
    return <p key={i}>{parts}</p>;
  });
}

function ToolResultCard({ tr }: { tr: ToolResult }) {
  const data = tr.data as Record<string, unknown> | undefined;
  if (!data || tr.status !== 'success') {
    return (
      <div className="rounded-lg border border-border-subtle bg-bg-page px-3 py-2 text-xs text-text-muted inline-flex items-center gap-1.5">
        <Wrench className="w-3 h-3" /> {tr.toolName}: {tr.error || tr.status}
      </div>
    );
  }

  // Scripture search cards
  if (tr.toolName === 'search_scriptures' && Array.isArray(data.items)) {
    const items = data.items as Array<{ slug: string; title: string; category?: string; deity?: string }>;
    if (items.length === 0) return null;
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {items.slice(0, 4).map((sc) => (
          <Link
            key={sc.slug}
            href={`/reader/${sc.slug}`}
            className="rounded-xl border border-border-subtle bg-bg-page p-3 hover:border-accent-gold transition flex items-center gap-2.5 text-xs"
          >
            <BookOpen className="w-4 h-4 text-accent-primary shrink-0" />
            <div className="min-w-0">
              <span className="block font-medium text-text-primary truncate">{sc.title}</span>
              <span className="block text-[10px] text-text-muted capitalize">
                {(sc.category || '').replace('_', ' ')}{sc.deity ? ` • ${sc.deity}` : ''}
              </span>
            </div>
          </Link>
        ))}
      </div>
    );
  }

  // Panchang card
  if (tr.toolName === 'get_daily_panchang') {
    const p = (data.panchang || data) as Record<string, string>;
    return (
      <Link
        href="/panchang"
        className="block rounded-xl border border-accent-gold/40 bg-bg-page p-3.5 text-xs space-y-2 hover:border-accent-gold"
      >
        <div className="flex items-center gap-1.5 font-medium text-text-primary">
          <Calendar className="w-3.5 h-3.5 text-accent-saffron" /> Panchang — {p.city || 'New Delhi'} ({p.date || 'Today'})
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
          <div><span className="text-text-muted block">Tithi</span><strong>{p.tithi || '—'}</strong></div>
          <div><span className="text-text-muted block">Nakshatra</span><strong>{p.nakshatra || '—'}</strong></div>
          <div><span className="text-text-muted block">Sunrise</span><strong>{p.sunrise || '—'}</strong></div>
          <div><span className="text-text-muted block">Rahu Kaal</span><strong>{p.rahuKaal || '—'}</strong></div>
        </div>
      </Link>
    );
  }

  // Festivals card
  if (tr.toolName === 'get_upcoming_observances' && Array.isArray(data.items)) {
    const items = data.items as Array<{ slug: string; name: string; festival_date: string }>;
    return (
      <div className="flex flex-wrap gap-2">
        {items.slice(0, 5).map((f) => (
          <Link
            key={f.slug}
            href="/festivals"
            className="px-3 py-1.5 rounded-full border border-border-subtle bg-bg-page text-xs hover:border-accent-gold"
          >
            <strong className="text-accent-saffron">{f.festival_date}</strong> • {f.name}
          </Link>
        ))}
      </div>
    );
  }

  // Puja guides card
  if (tr.toolName === 'search_puja_guides' && Array.isArray(data.items)) {
    const items = data.items as Array<{ slug: string; title: string; deity?: string }>;
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {items.slice(0, 4).map((g) => (
          <Link
            key={g.slug}
            href={`/puja/${g.slug}`}
            className="rounded-xl border border-border-subtle bg-bg-page p-3 hover:border-accent-gold flex items-center gap-2 text-xs"
          >
            <Flame className="w-4 h-4 text-accent-saffron shrink-0" />
            <span className="font-medium text-text-primary truncate">{g.title}</span>
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-border-subtle bg-bg-page text-[11px] text-text-muted">
      <Wrench className="w-3 h-3 text-accent-gold" /> Consulted {tr.toolName}
    </div>
  );
}

export default function CompanionPage() {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [conversations, setConversations] = useState<ConvSummary[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const loadConversations = () => {
    fetch('/api/ai/conversations')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setConversations(d.items ?? []))
      .catch(() => undefined);
  };

  useEffect(() => {
    loadConversations();
  }, []);

  const openConversation = async (id: string) => {
    const res = await fetch(`/api/ai/conversations/${id}`);
    if (!res.ok) return;
    const data = await res.json();
    setConversationId(id);
    setMessages(
      (data.messages ?? []).map((m: { role: 'user' | 'assistant'; content: string; provider?: string; model?: string }) => ({
        role: m.role,
        content: m.content,
        provider: m.provider,
        model: m.model,
      }))
    );
    setHistoryOpen(false);
  };

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;

    setMessages((prev) => [...prev, { role: 'user', content: clean }]);
    setInput('');
    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ conversationId, message: clean, stream: true }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        setMessages((prev) => [...prev, { role: 'assistant', content: data.error || 'Could not reach companion.' }]);
        return;
      }

      // Stream SSE deltas live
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
              provider?: string;
              model?: string;
              toolResults?: ToolResult[];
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
              setMessages((prev) => {
                const next = [...prev];
                const last = next[next.length - 1];
                if (last && last.role === 'assistant') {
                  next[next.length - 1] = {
                    ...last,
                    provider: parsed.provider,
                    model: parsed.model,
                    toolResults: parsed.toolResults,
                  };
                }
                return next;
              });
            }
          } catch {
            // ignore partial JSON chunk
          }
        }
      }
      loadConversations();
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        setMessages((prev) => [...prev, { role: 'assistant', content: 'Response cancelled.' }]);
      } else {
        setMessages((prev) => [...prev, { role: 'assistant', content: 'Network error communicating with AI Companion.' }]);
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-5 min-h-[70vh]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">MCP-Grounded Assistant</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold flex items-center gap-2.5">
            <Compass className="w-7 h-7 text-accent-gold" />
            AI Spiritual Companion
          </h1>
          <p className="text-sm text-text-secondary">
            Answers grounded in verified scriptures, Panchang, Pujas, and routines via controlled MCP tools.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setConversationId(undefined);
              setMessages([]);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border-subtle bg-bg-elevated text-xs hover:border-accent-gold"
          >
            <Plus className="w-3.5 h-3.5" /> New Chat
          </button>
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border-subtle bg-bg-elevated text-xs hover:border-accent-gold"
          >
            <History className="w-3.5 h-3.5" /> History ({conversations.length})
          </button>
        </div>
      </div>

      {historyOpen && (
        <div className="rounded-xl border border-border-subtle bg-bg-surface p-3 space-y-1.5 max-h-48 overflow-y-auto">
          {conversations.length === 0 ? (
            <p className="text-xs text-text-muted px-2 py-1">Sign in under Settings to access saved conversation history.</p>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => openConversation(c.id)}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-bg-elevated text-xs flex justify-between gap-2"
              >
                <span className="truncate font-medium text-text-primary">{c.title}</span>
                <span className="text-text-muted shrink-0">{new Date(c.last_activity_at).toLocaleDateString()}</span>
              </button>
            ))
          )}
        </div>
      )}

      {/* Chat Transcript */}
      <div className="flex-1 rounded-2xl border border-border-subtle bg-bg-elevated p-4 sm:p-6 space-y-4 overflow-y-auto max-h-[58vh]">
        {messages.length === 0 ? (
          <div className="py-10 text-center space-y-4">
            <p className="font-serif text-text-secondary">Ask about verified scriptures, daily routines, Panchang, or guided pujas.</p>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => sendMessage(s)}
                  className="px-3.5 py-2 rounded-full border border-border-subtle bg-bg-surface text-xs hover:border-accent-gold transition"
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
                className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-1 ${
                  m.role === 'user'
                    ? 'bg-accent-primary text-parchment'
                    : 'bg-bg-surface border border-border-subtle text-text-primary'
                }`}
              >
                {m.role === 'assistant' ? renderSafeMarkdown(m.content) : m.content}
              </div>
              {m.toolResults && m.toolResults.length > 0 && (
                <div className="max-w-[90%] space-y-2 w-full">
                  {m.toolResults.map((tr, ti) => (
                    <ToolResultCard key={ti} tr={tr} />
                  ))}
                </div>
              )}
              {m.provider && (
                <span className="text-[10px] text-text-muted px-1">
                  {m.provider === 'none' ? 'Direct MCP Lookup' : `AI-Assisted (${m.provider} • ${m.model})`}
                </span>
              )}
            </div>
          ))
        )}
        {loading && <div className="text-xs text-text-muted italic">Consulting verified MCP tools…</div>}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask for a scripture, Panchang, routine, or explanation…"
          aria-label="Message AI Companion"
          className="flex-1 px-4 py-3 rounded-xl border border-border-subtle bg-bg-elevated text-sm"
        />
        {loading ? (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            aria-label="Cancel response"
            className="px-4 py-3 rounded-xl bg-stone text-parchment inline-flex items-center gap-1.5 text-sm"
          >
            <Square className="w-4 h-4" /> Stop
          </button>
        ) : (
          <button
            type="submit"
            className="px-5 py-3 rounded-xl bg-accent-primary text-parchment inline-flex items-center gap-1.5 text-sm font-medium"
          >
            <Send className="w-4 h-4" /> Send
          </button>
        )}
      </form>
    </div>
  );
}
