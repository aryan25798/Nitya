'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Search } from 'lucide-react';
import PaginationBar from '@/components/ui/PaginationBar';
import SearchInput from '@/components/ui/SearchInput';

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
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState<'created_desc' | 'name_asc' | 'email_asc' | 'malas_desc'>('created_desc');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        sort,
      });
      if (q.trim()) params.set('q', q.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
      }
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, sort, page, pageSize]);

  useEffect(() => {
    void load();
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
    void load();
  };

  const inspectUser = async (id: string) => {
    const res = await fetch(`/api/admin/users/${id}`);
    if (res.ok) setDetail(await res.json());
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1 border-b border-[#2d2620] pb-4">
        <p className="text-[10px] uppercase tracking-[0.26em] text-[#d4a853] font-medium">
          The Brass Ledger • Directory
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#f2eae0] tracking-tight">
          User Management
        </h1>
        <p className="text-xs text-[#968674]">{total} registered users • Password hashes and tokens are never exposed.</p>
      </div>

      {msg && <div role="status" className="border-l-2 border-[#d4a853] bg-[#d4a853]/10 px-4 py-2 text-xs text-[#f0e8dc]">{msg}</div>}

      <div className="flex flex-wrap items-end gap-4">
        <SearchInput
          variant="admin"
          value={q}
          onChange={(v) => {
            setPage(1);
            setQ(v);
          }}
          placeholder="Search by email or display name…"
          loading={loading}
          className="flex-1 min-w-[220px] max-w-md"
        />
        <select
          aria-label="Status filter"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="py-2 bg-transparent border-b border-[#3a3027] text-xs text-[#f2eae0] focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        <select
          aria-label="Sort users"
          value={sort}
          onChange={(e) => {
            setPage(1);
            setSort(e.target.value as typeof sort);
          }}
          className="py-2 bg-transparent border-b border-[#3a3027] text-xs text-[#f2eae0] focus:outline-none"
        >
          <option value="created_desc">Newest First</option>
          <option value="name_asc">Name A–Z</option>
          <option value="email_asc">Email A–Z</option>
          <option value="malas_desc">Most Malas</option>
        </select>
      </div>

      {/* Mobile User Cards */}
      <div className="md:hidden divide-y divide-[#2d2620] border-y border-[#2d2620]">
        {items.map((u) => (
          <div key={u.id} className="py-4 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-white truncate">{u.display_name || 'Devotee'}</div>
                <div className="text-[11px] text-slate-500 truncate">{u.email}</div>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] uppercase shrink-0 ${u.status === 'active' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'}`}>
                {u.status}
              </span>
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
              <span>{u.city || '—'}</span>
              <span>{u.playlist_count} playlists</span>
              <span>{u.routine_count} routines</span>
              <span>{u.total_malas} malas</span>
            </div>
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => inspectUser(u.id)} className="px-3 py-1.5 border border-slate-700 text-slate-200 inline-flex items-center gap-1">
                <Eye className="w-3 h-3" /> View
              </button>
              <button type="button" onClick={() => toggleStatus(u)} className="px-3 py-1.5 border border-slate-700 text-slate-200">
                {u.status === 'active' ? 'Suspend' : 'Reactivate'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden md:block rounded-xl border border-slate-800 bg-slate-900 overflow-x-auto">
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
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-[#968674]">
                  <Search className="w-4 h-4 mx-auto mb-1 opacity-50" />
                  No users matched your search.
                </td>
              </tr>
            ) : (
              items.map((u) => (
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
              ))
            )}
          </tbody>
        </table>
      </div>

      <PaginationBar
        variant="admin"
        page={page}
        pageSize={pageSize}
        total={total}
        totalPages={totalPages}
        loading={loading}
        storageKey="nd_admin_users_ps"
        onPageChange={setPage}
        onPageSizeChange={(sz) => {
          setPageSize(sz);
          setPage(1);
        }}
      />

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
