'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Bell, XCircle } from 'lucide-react';
import SearchInput from '@/components/ui/SearchInput';
import PaginationBar from '@/components/ui/PaginationBar';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

export default function AdminRemindersPage() {
  const [items, setItems] = useState<Array<{ id: string; user_email: string | null; title: string; time_of_day: string; status: string; last_delivery_status: string | null }>>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (q.trim()) params.set('q', q.trim());
    if (status !== 'all') params.set('status', status);
    const res = await fetch(`/api/admin/reminders?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setItems(d.items ?? []);
      setTotal(d.total ?? 0);
      setTotalPages(d.totalPages ?? 1);
    }
  }, [page, pageSize, q, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const cancel = async (id: string) => {
    await fetch(`/api/admin/reminders?id=${id}`, { method: 'DELETE' });
    setConfirmCancelId(null);
    void load();
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1 border-b border-[#2d2620] pb-4">
        <p className="text-[10px] uppercase tracking-[0.26em] text-[#d4a853] font-medium">
          The Brass Ledger • Alerts
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#f2eae0] flex items-center gap-2.5">
          <Bell className="w-6 h-6 text-[#d4a853]" /> Reminder Monitoring
        </h1>
        <p className="text-xs text-[#968674]">{total} scheduled reminders</p>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <SearchInput
          variant="admin"
          value={q}
          onChange={(v) => {
            setPage(1);
            setQ(v);
          }}
          placeholder="Search title or user email…"
          className="flex-1 min-w-[220px] max-w-md"
        />
        <select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} className="py-2 bg-transparent border-b border-[#3a3027] text-xs text-[#f2eae0]">
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {/* Mobile Reminder Record Views */}
      <div className="md:hidden divide-y divide-[#2d2620] border border-[#2d2620] bg-[#181411]">
        {items.map((r) => (
          <div key={r.id} className="p-4 flex items-center justify-between gap-3 text-xs">
            <div className="min-w-0 space-y-1">
              <div className="font-medium text-[#f2eae0] truncate">{r.title}</div>
              <div className="text-[11px] text-[#a69684] truncate">
                <span className="font-mono text-[#e0b96a]">{r.time_of_day}</span> • <span className="uppercase">{r.status}</span> • {r.user_email || '—'}
              </div>
            </div>
            {r.status !== 'cancelled' && (
              <button type="button" onClick={() => setConfirmCancelId(r.id)} className="px-3 min-h-[38px] border border-red-500/40 text-red-400 inline-flex items-center gap-1 shrink-0">
                <XCircle className="w-3.5 h-3.5" /> Cancel
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="hidden md:block border border-[#2d2620] bg-[#181411] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#110f0d] text-[#a69684] border-b border-[#2d2620]">
            <tr><th className="p-3">User</th><th className="p-3">Title</th><th className="p-3">Time</th><th className="p-3">Status</th><th className="p-3">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-[#2d2620]">
            {items.map((r) => (
              <tr key={r.id}>
                <td className="p-3 text-[#cec0af]">{r.user_email || '—'}</td>
                <td className="p-3 text-[#f2eae0]">{r.title}</td>
                <td className="p-3 font-mono text-[#e0b96a]">{r.time_of_day}</td>
                <td className="p-3 uppercase text-[10px]">{r.status}</td>
                <td className="p-3">
                  {r.status !== 'cancelled' && (
                    <button type="button" onClick={() => setConfirmCancelId(r.id)} className="text-red-400 inline-flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                  )}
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
        onPageChange={setPage}
        onPageSizeChange={(sz) => {
          setPageSize(sz);
          setPage(1);
        }}
      />

      <ConfirmDialog
        variant="admin"
        open={Boolean(confirmCancelId)}
        title="Cancel this reminder?"
        description="The reminder status will be set to cancelled and recorded in the audit log."
        confirmLabel="Cancel Reminder"
        onCancel={() => setConfirmCancelId(null)}
        onConfirm={() => confirmCancelId && void cancel(confirmCancelId)}
      />
    </div>
  );
}
