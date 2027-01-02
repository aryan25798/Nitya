'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Flag, ShieldAlert } from 'lucide-react';
import SearchInput from '@/components/ui/SearchInput';
import PaginationBar from '@/components/ui/PaginationBar';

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
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [provider, setProvider] = useState('all');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState<'activity_desc' | 'tokens_desc' | 'messages_desc'>('activity_desc');
  const [reason, setReason] = useState('');
  const [search, setSearch] = useState('');
  const [inspected, setInspected] = useState<{
    conversation: Record<string, unknown>;
    messages: Array<{ id: string; role: string; content: string; provider: string | null; created_at: string }>;
    toolExecutions: Array<{ id: string; mcp_server: string; tool_name: string; status: string; duration_ms: number }>;
  } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      sort,
    });
    if (search.trim()) params.set('q', search.trim());
    if (provider !== 'all') params.set('provider', provider);
    if (status !== 'all') params.set('status', status);
    const res = await fetch(`/api/admin/ai/conversations?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
    }
  }, [page, pageSize, sort, search, provider, status]);

  useEffect(() => {
    void load();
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
    void load();
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1 border-b border-[#2d2620] pb-4">
        <p className="text-[10px] uppercase tracking-[0.26em] text-[#d4a853] font-medium">
          The Brass Ledger • AI Observability
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#f2eae0]">
          AI Conversation History
        </h1>
        <p className="text-xs text-[#968674]">
          {total} conversations • Privileged access requires an explicit justification reason.
        </p>
      </div>

      <div className="border border-[#d4a853]/30 bg-[#d4a853]/5 p-3.5 flex flex-wrap items-center gap-3 text-xs">
        <ShieldAlert className="w-4 h-4 text-[#d4a853] shrink-0" />
        <label htmlFor="inspect-reason" className="text-[#e0b96a] font-medium">Audit Justification:</label>
        <input
          id="inspect-reason"
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Enter ticket / incident reason (min 5 chars) before inspecting..."
          className="flex-1 min-w-[240px] px-3 py-1.5 bg-[#110f0d] border border-[#3a3027] text-[#f2eae0] placeholder:text-[#7f7060]"
        />
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <SearchInput
          variant="admin"
          value={search}
          onChange={(v) => {
            setPage(1);
            setSearch(v);
          }}
          placeholder="Search title, conversation ID, or user ID…"
          className="flex-1 min-w-[220px] max-w-md"
        />
        <select value={provider} onChange={(e) => { setPage(1); setProvider(e.target.value); }} className="py-2 bg-transparent border-b border-[#3a3027] text-xs text-[#f2eae0]">
          <option value="all">All Providers</option>
          <option value="openai">OpenAI</option>
          <option value="gemini">Gemini</option>
          <option value="none">Direct Archive</option>
        </select>
        <select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} className="py-2 bg-transparent border-b border-[#3a3027] text-xs text-[#f2eae0]">
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="flagged">Flagged</option>
          <option value="error">Error</option>
        </select>
        <select value={sort} onChange={(e) => { setPage(1); setSort(e.target.value as typeof sort); }} className="py-2 bg-transparent border-b border-[#3a3027] text-xs text-[#f2eae0]">
          <option value="activity_desc">Latest Activity</option>
          <option value="tokens_desc">Highest Tokens</option>
          <option value="messages_desc">Most Messages</option>
        </select>
      </div>

      {msg && <div role="status" className="border-l-2 border-[#d4a853] bg-[#d4a853]/10 px-4 py-2 text-xs text-[#f0e8dc]">{msg}</div>}

      {/* Mobile Conversation Record Views */}
      <div className="md:hidden divide-y divide-[#2d2620] border border-[#2d2620] bg-[#181411]">
        {items.map((c) => (
          <div key={c.id} className="p-4 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-medium text-[#f2eae0] truncate">{c.title}</div>
                <div className="text-[10px] font-mono text-[#877867] truncate">{c.id}</div>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] uppercase shrink-0 ${c.status === 'flagged' ? 'bg-red-500/20 text-red-300' : 'bg-[#2a231d] text-[#cec0af]'}`}>
                {c.status}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#a69684]">
              <span>{c.provider || '—'} / {c.model || '—'}</span>
              <span className="tabular-nums">{c.total_tokens} tok</span>
              <span className="tabular-nums">{c.tool_call_count} tools</span>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => inspect(c.id)} className="px-3 min-h-[38px] border border-[#42372e] text-[#e0d3c2] inline-flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" /> Inspect
              </button>
              <button type="button" onClick={() => flagConv(c.id)} className="px-3 min-h-[38px] border border-red-500/40 text-red-300 inline-flex items-center gap-1">
                <Flag className="w-3.5 h-3.5" /> Flag
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden md:block border border-[#2d2620] bg-[#181411] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#110f0d] text-[#a69684] border-b border-[#2d2620]">
            <tr>
              <th className="p-3">Conversation</th>
              <th className="p-3">Provider / Model</th>
              <th className="p-3">Tokens</th>
              <th className="p-3">Tools</th>
              <th className="p-3">Status</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2d2620]">
            {items.map((c) => (
              <tr key={c.id}>
                <td className="p-3">
                  <div className="font-medium text-[#f2eae0] truncate max-w-[240px]">{c.title}</div>
                  <div className="text-[10px] font-mono text-[#877867]">{c.id}</div>
                </td>
                <td className="p-3 text-[#cec0af]">{c.provider || '—'} / {c.model || '—'}</td>
                <td className="p-3 text-[#cec0af] tabular-nums">{c.total_tokens}</td>
                <td className="p-3 text-[#cec0af] tabular-nums">{c.tool_call_count}</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${c.status === 'flagged' ? 'bg-red-500/20 text-red-300' : 'bg-[#2a231d] text-[#cec0af]'}`}>
                    {c.status}
                  </span>
                </td>
                <td className="p-3 flex gap-2">
                  <button type="button" onClick={() => inspect(c.id)} className="px-2.5 py-1 border border-[#42372e] text-[#e0d3c2] inline-flex items-center gap-1">
                    <Eye className="w-3 h-3" /> Inspect
                  </button>
                  <button type="button" onClick={() => flagConv(c.id)} className="px-2.5 py-1 border border-red-500/40 text-red-300 inline-flex items-center gap-1">
                    <Flag className="w-3 h-3" /> Flag
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PaginationBar
        variant="admin"
        page={page}
        pageSize={pageSize}
        total={total}
        totalPages={totalPages}
        storageKey="nd_admin_ai_conv_ps"
        onPageChange={setPage}
        onPageSizeChange={(sz) => {
          setPageSize(sz);
          setPage(1);
        }}
      />

      {inspected && (
        <section className="border border-[#2d2620] bg-[#181411] p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-semibold text-[#f2eae0]">Conversation Transcript (Read-Only Immutable View)</h2>
            <button type="button" onClick={() => setInspected(null)} className="text-xs text-[#a69684]">Close</button>
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {inspected.messages.map((m) => (
              <div key={m.id} className={`p-3 text-xs border ${m.role === 'user' ? 'bg-[#110f0d] border-[#3a3027]' : 'bg-[#201b17] border-[#3a3027]'}`}>
                <span className="uppercase font-semibold text-[#d4a853] text-[10px]">{m.role}</span>
                <p className="mt-1 text-[#f2eae0] whitespace-pre-wrap">{m.content}</p>
              </div>
            ))}
          </div>
          {inspected.toolExecutions.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-[#a69684]">MCP Tool Executions</h3>
              {inspected.toolExecutions.map((te) => (
                <div key={te.id} className="text-[11px] font-mono bg-[#110f0d] p-2 border border-[#2d2620]">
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
