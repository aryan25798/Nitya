'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Search } from 'lucide-react';

interface UserRow {
  id: string;
  email: string;
  display_name: string | null;
  status: string;
  city: string | null;
  playlist_count: number;
  routine_count: number;
  total_malas: number;
  created_at: string;
}

export default function AdminUsersPage() {
  const [items, setItems] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    const res = await fetch(`/api/admin/users?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
    }
  }, [q]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleStatus = async (u: UserRow) => {
    const next = u.status === 'active' ? 'suspended' : 'active';
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next, reason: `Admin toggled status to ${next}` }),
    });
    const data = await res.json();
    if (!res.ok) setMsg(data.error || 'Action denied');
    else setMsg(`User ${u.email} status updated to ${next}.`);
    load();
  };

  const inspectUser = async (id: string) => {
    const res = await fetch(`/api/admin/users/${id}`);
    if (res.ok) setDetail(await res.json());
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-white">User Management</h1>
        <p className="text-xs text-slate-400">{total} registered users • Password hashes and tokens are never exposed.</p>
      </div>

      {msg && <div role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">{msg}</div>}

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by email or display name…"
          className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs"
        />
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
            <tr>
              <th className="p-3">User</th>
              <th className="p-3">Status</th>
              <th className="p-3">City</th>
              <th className="p-3">Playlists / Routines</th>
              <th className="p-3">Malas</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {items.map((u) => (
              <tr key={u.id}>
                <td className="p-3">
                  <div className="font-medium text-white">{u.display_name || 'Devotee'}</div>
                  <div className="text-[11px] text-slate-500">{u.email}</div>
                </td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${u.status === 'active' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'}`}>
                    {u.status}
                  </span>
                </td>
                <td className="p-3 text-slate-400">{u.city || '—'}</td>
                <td className="p-3 text-slate-300">{u.playlist_count} / {u.routine_count}</td>
                <td className="p-3 text-slate-300">{u.total_malas}</td>
                <td className="p-3 flex gap-2">
                  <button type="button" onClick={() => inspectUser(u.id)} className="px-2.5 py-1 rounded border border-slate-700 text-slate-200 inline-flex items-center gap-1">
                    <Eye className="w-3 h-3" /> Inspect
                  </button>
                  <button type="button" onClick={() => toggleStatus(u)} className="px-2.5 py-1 rounded border border-slate-700 text-amber-300">
                    {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {detail && (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-2">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-semibold text-white">Authorized User Inspection (Audited)</h2>
            <button type="button" onClick={() => setDetail(null)} className="text-xs text-slate-400 hover:text-white">Close</button>
          </div>
          <pre className="text-[11px] overflow-x-auto max-h-64 text-slate-300 bg-slate-950 p-3 rounded-lg">
            {JSON.stringify(detail, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
