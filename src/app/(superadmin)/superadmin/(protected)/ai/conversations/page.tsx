'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Flag, ShieldAlert } from 'lucide-react';

interface ConvRow {
  id: string;
  user_id: string | null;
  title: string;
  provider: string | null;
  model: string | null;
  status: string;
  total_tokens: number;
  message_count: number;
  tool_call_count: number;
  last_activity_at: string;
}

export default function AdminAiConversationsPage() {
  const [items, setItems] = useState<ConvRow[]>([]);
  const [reason, setReason] = useState('');
  const [search, setSearch] = useState('');
  const [inspected, setInspected] = useState<{
    conversation: Record<string, unknown>;
    messages: Array<{ id: string; role: string; content: string; provider: string | null; created_at: string }>;
    toolExecutions: Array<{ id: string; mcp_server: string; tool_name: string; status: string; duration_ms: number }>;
  } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/ai/conversations');
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const inspect = async (id: string) => {
    setMsg(null);
    if (reason.trim().length < 5) {
      setMsg('Enter an explicit audit justification reason (minimum 5 characters) before inspecting a conversation.');
      return;
    }
    const res = await fetch(`/api/admin/ai/conversations/${id}?reason=${encodeURIComponent(reason.trim())}`);
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'Access denied');
      return;
    }
    setInspected(data);
  };

  const flagConv = async (id: string) => {
    await fetch(`/api/admin/ai/conversations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'flagged', flagReason: 'Flagged during admin safety review' }),
    });
    setMsg('Conversation flagged and logged to immutable audit trail.');
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-white">AI Conversation Observability</h1>
        <p className="text-xs text-slate-400">
          Privileged access requires an explicit justification reason. Every inspection is recorded in immutable audit logs.
        </p>
      </div>

      <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5 flex flex-wrap items-center gap-3 text-xs">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
        <label htmlFor="inspect-reason" className="text-amber-200 font-medium">Audit Justification:</label>
        <input
          id="inspect-reason"
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Enter ticket / incident reason (min 5 chars) before inspecting..."
          className="flex-1 min-w-[240px] px-3 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-200 placeholder:text-slate-500"
        />
        <input
          type="search"
          aria-label="Filter conversations"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by title or ID..."
          className="px-3 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-200 placeholder:text-slate-500"
        />
      </div>

      {msg && <div role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">{msg}</div>}

      <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
            <tr>
              <th className="p-3">Conversation</th>
              <th className="p-3">Provider / Model</th>
              <th className="p-3">Tokens</th>
              <th className="p-3">Tools</th>
              <th className="p-3">Status</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {items
              .filter((c) => !search.trim() || c.title.toLowerCase().includes(search.toLowerCase()) || c.id.includes(search.trim()))
              .map((c) => (
              <tr key={c.id}>
                <td className="p-3">
                  <div className="font-medium text-white truncate max-w-[240px]">{c.title}</div>
                  <div className="text-[10px] font-mono text-slate-500">{c.id}</div>
                </td>
                <td className="p-3 text-slate-300">{c.provider || '—'} / {c.model || '—'}</td>
                <td className="p-3 text-slate-300">{c.total_tokens}</td>
                <td className="p-3 text-slate-300">{c.tool_call_count}</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${c.status === 'flagged' ? 'bg-red-500/20 text-red-300' : 'bg-slate-700 text-slate-300'}`}>
                    {c.status}
                  </span>
                </td>
                <td className="p-3 flex gap-2">
                  <button type="button" onClick={() => inspect(c.id)} className="px-2.5 py-1 rounded border border-slate-700 inline-flex items-center gap-1">
                    <Eye className="w-3 h-3" /> Inspect
                  </button>
                  <button type="button" onClick={() => flagConv(c.id)} className="px-2.5 py-1 rounded border border-red-500/40 text-red-300 inline-flex items-center gap-1">
                    <Flag className="w-3 h-3" /> Flag
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {inspected && (
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-semibold text-white">Conversation Transcript (Read-Only Immutable View)</h2>
            <button type="button" onClick={() => setInspected(null)} className="text-xs text-slate-400">Close</button>
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {inspected.messages.map((m) => (
              <div key={m.id} className={`p-3 rounded-lg text-xs border ${m.role === 'user' ? 'bg-slate-950 border-slate-700' : 'bg-slate-800/60 border-slate-700'}`}>
                <span className="uppercase font-semibold text-amber-400 text-[10px]">{m.role}</span>
                <p className="mt-1 text-slate-200 whitespace-pre-wrap">{m.content}</p>
              </div>
            ))}
          </div>
          {inspected.toolExecutions.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-400">MCP Tool Executions</h3>
              {inspected.toolExecutions.map((te) => (
                <div key={te.id} className="text-[11px] font-mono bg-slate-950 p-2 rounded border border-slate-800">
                  {te.mcp_server}.{te.tool_name} — {te.status} ({te.duration_ms}ms)
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
