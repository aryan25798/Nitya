'use client';

import React, { useRef, useState } from 'react';
import { Compass, Send, Square, Wrench } from 'lucide-react';

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
  provider?: string;
  model?: string;
  toolResults?: Array<{ toolName: string; status: string; data?: unknown; error?: string }>;
}

const SUGGESTIONS = [
  'Find Hanuman Chalisa in Hindi with meaning',
  'What is today’s Panchang and tithi?',
  'Find upcoming Ekadashi and festivals',
  'Show me Rudrabhishek puja guides',
];

export default function CompanionPage() {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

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
        body: JSON.stringify({ conversationId, message: clean, stream: false }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [...prev, { role: 'assistant', content: data.error || 'Could not reach companion.' }]);
      } else {
        setConversationId(data.conversationId);
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: data.content,
            provider: data.provider,
            model: data.model,
            toolResults: data.toolResults,
          },
        ]);
      }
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
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">MCP-Grounded Assistant</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold flex items-center gap-2.5">
          <Compass className="w-7 h-7 text-accent-gold" />
          AI Spiritual Companion
        </h1>
        <p className="text-sm text-text-secondary">
          Powered by controlled MCP tools (Scripture, Personal Library, Panchang, Japamala, Puja, Reminders). Never alters original scriptures.
        </p>
      </div>

      {/* Chat Transcript */}
      <div className="flex-1 rounded-2xl border border-border-subtle bg-bg-elevated p-4 sm:p-6 space-y-4 overflow-y-auto max-h-[55vh]">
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
            <div key={idx} className={`flex flex-col gap-1.5 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-accent-primary text-parchment'
                    : 'bg-bg-surface border border-border-subtle text-text-primary'
                }`}
              >
                {m.content}
              </div>
              {m.toolResults && m.toolResults.length > 0 && (
                <div className="max-w-[88%] space-y-2 w-full">
                  {m.toolResults.map((tr, ti) => (
                    <div key={ti} className="rounded-lg border border-border-subtle bg-bg-page p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between text-text-muted">
                        <span className="inline-flex items-center gap-1 font-medium text-text-primary">
                          <Wrench className="w-3 h-3 text-accent-gold" /> MCP Tool: {tr.toolName}
                        </span>
                        <span className="uppercase">{tr.status}</span>
                      </div>
                      {tr.data !== undefined && (
                        <pre className="text-[11px] overflow-x-auto max-h-36 text-text-secondary">
                          {JSON.stringify(tr.data, null, 2)}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {m.provider && (
                <span className="text-[10px] text-text-muted px-1">
                  Provider: {m.provider} • Model: {m.model}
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
