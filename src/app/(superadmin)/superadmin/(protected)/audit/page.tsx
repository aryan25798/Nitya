'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { FileSearch } from 'lucide-react';

interface AuditRow {
  id: string;
  actor_type: string;
  actor_email: string | null;
  action: string;
  target_entity: string;
  target_id: string | null;
  result: string;
  reason: string | null;
  created_at: string;
}

export default function AdminAuditPage() {
  const [items, setItems] = useState<AuditRow[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [resultFilter, setResultFilter] = useState('all');

  const load = useCallback(async () => {
    const params = new URLSearchParams({ pageSize: '40' });
    if (q.trim()) params.set('q', q.trim());
    if (resultFilter !== 'all') params.set('result', resultFilter);
    const res = await fetch(`/api/admin/audit?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
    }
  }, [q, resultFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-white flex items-center gap-2"><FileSearch className="w-6 h-6 text-amber-400" /> Immutable Audit Logs</h1>
        <p className="text-xs text-slate-400">{total} append-only records protected by PostgreSQL mutation-blocking trigger.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search action, actor, reason, target ID…"
          className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs min-w-[260px]"
        />
        <select value={resultFilter} onChange={(e) => setResultFilter(e.target.value)} className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs">
          <option value="all">All Results</option>
          <option value="success">Success</option>
          <option value="denied">Denied</option>
          <option value="failure">Failure</option>
          <option value="conflict">Conflict</option>
        </select>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
            <tr>
              <th className="p-3">Time</th>
              <th className="p-3">Actor</th>
              <th className="p-3">Action</th>
              <th className="p-3">Entity</th>
              <th className="p-3">Result</th>
              <th className="p-3">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {items.map((a) => (
              <tr key={a.id}>
                <td className="p-3 text-slate-500 whitespace-nowrap">{new Date(a.created_at).toLocaleString()}</td>
                <td className="p-3 text-slate-200">{a.actor_email || a.actor_type}</td>
                <td className="p-3 font-mono text-amber-300">{a.action}</td>
                <td className="p-3 text-slate-400">{a.target_entity}</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${
                    a.result === 'success' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'
                  }`}>
                    {a.result}
                  </span>
                </td>
                <td className="p-3 text-slate-400 max-w-xs truncate">{a.reason || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
