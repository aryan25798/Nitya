'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ListMusic, Trash2 } from 'lucide-react';
import SearchInput from '@/components/ui/SearchInput';
import PaginationBar from '@/components/ui/PaginationBar';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

export default function AdminPlaylistsPage() {
  const [data, setData] = useState<{
    playlists: Array<{ id: string; name: string; collection_type: string; user_email: string | null; item_count: number }>;
    routines: Array<{ id: string; name: string; schedule_type: string; user_email: string | null; step_count: number }>;
    totalPlaylists: number;
    totalRoutines: number;
    totalPages: number;
  }>({ playlists: [], routines: [], totalPlaylists: 0, totalRoutines: 0, totalPages: 1 });
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [confirmTarget, setConfirmTarget] = useState<{ type: 'playlist' | 'routine'; id: string; name: string } | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (q.trim()) params.set('q', q.trim());
    const res = await fetch(`/api/admin/playlists?${params.toString()}`);
    if (res.ok) setData(await res.json());
  }, [q, page, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  const del = async (type: 'playlist' | 'routine', id: string) => {
    await fetch(`/api/admin/playlists?type=${type}&id=${id}`, { method: 'DELETE' });
    setConfirmTarget(null);
    void load();
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-[#2d2620] pb-4">
        <p className="text-[10px] uppercase tracking-[0.26em] text-[#d4a853] font-medium">
          The Brass Ledger • User Collections
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#f2eae0] flex items-center gap-2.5">
          <ListMusic className="w-6 h-6 text-[#d4a853]" /> Playlists &amp; Routines
        </h1>
      </div>

      <SearchInput
        variant="admin"
        value={q}
        onChange={(v) => {
          setPage(1);
          setQ(v);
        }}
        placeholder="Search by name or owner email…"
        className="max-w-md"
      />

      <section className="border border-[#2d2620] bg-[#181411] p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-[#f2eae0] mb-3">Playlists ({data.totalPlaylists})</h2>
        <div className="md:hidden divide-y divide-[#2d2620]">
          {data.playlists.map((p) => (
            <div key={p.id} className="py-3 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="font-medium text-[#f2eae0] truncate">{p.name}</div>
                <div className="text-[11px] text-[#a69684] truncate">{p.collection_type} • {p.user_email || '—'} • {p.item_count} items</div>
              </div>
              <button type="button" onClick={() => setConfirmTarget({ type: 'playlist', id: p.id, name: p.name })} aria-label={`Delete ${p.name}`} className="min-w-[40px] min-h-[40px] flex items-center justify-center text-red-400 shrink-0">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
        <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="text-[#a69684] border-b border-[#2d2620]">
            <tr><th className="py-2">Name</th><th className="py-2">Type</th><th className="py-2">Owner</th><th className="py-2">Items</th><th className="py-2">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-[#2d2620]">
            {data.playlists.map((p) => (
              <tr key={p.id}>
                <td className="py-2 text-[#f2eae0]">{p.name}</td>
                <td className="py-2 text-[#a69684]">{p.collection_type}</td>
                <td className="py-2 text-[#a69684]">{p.user_email || '—'}</td>
                <td className="py-2">{p.item_count}</td>
                <td className="py-2">
                  <button type="button" onClick={() => setConfirmTarget({ type: 'playlist', id: p.id, name: p.name })} className="text-red-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </section>

      <section className="border border-[#2d2620] bg-[#181411] p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-[#f2eae0] mb-3">Routines ({data.totalRoutines})</h2>
        <div className="md:hidden divide-y divide-[#2d2620]">
          {data.routines.map((r) => (
            <div key={r.id} className="py-3 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="font-medium text-[#f2eae0] truncate">{r.name}</div>
                <div className="text-[11px] text-[#a69684] truncate">{r.schedule_type} • {r.user_email || '—'} • {r.step_count} steps</div>
              </div>
              <button type="button" onClick={() => setConfirmTarget({ type: 'routine', id: r.id, name: r.name })} aria-label={`Delete ${r.name}`} className="min-w-[40px] min-h-[40px] flex items-center justify-center text-red-400 shrink-0">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
        <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="text-[#a69684] border-b border-[#2d2620]">
            <tr><th className="py-2">Name</th><th className="py-2">Schedule</th><th className="py-2">Owner</th><th className="py-2">Steps</th><th className="py-2">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-[#2d2620]">
            {data.routines.map((r) => (
              <tr key={r.id}>
                <td className="py-2 text-[#f2eae0]">{r.name}</td>
                <td className="py-2 text-[#a69684]">{r.schedule_type}</td>
                <td className="py-2 text-[#a69684]">{r.user_email || '—'}</td>
                <td className="py-2">{r.step_count}</td>
                <td className="py-2">
                  <button type="button" onClick={() => setConfirmTarget({ type: 'routine', id: r.id, name: r.name })} className="text-red-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </section>

      <PaginationBar
        variant="admin"
        page={page}
        pageSize={pageSize}
        total={Math.max(data.totalPlaylists, data.totalRoutines)}
        totalPages={data.totalPages}
        onPageChange={setPage}
        onPageSizeChange={(sz) => {
          setPageSize(sz);
          setPage(1);
        }}
      />

      <ConfirmDialog
        variant="admin"
        open={Boolean(confirmTarget)}
        title={confirmTarget ? `Delete ${confirmTarget.type} "${confirmTarget.name}"?` : ''}
        description="This permanently removes the user collection and writes an audit record."
        confirmLabel="Delete"
        onCancel={() => setConfirmTarget(null)}
        onConfirm={() => confirmTarget && void del(confirmTarget.type, confirmTarget.id)}
      />
    </div>
  );
}
