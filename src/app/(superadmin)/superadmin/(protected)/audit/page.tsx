'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { FileSearch } from 'lucide-react';
import SearchInput from '@/components/ui/SearchInput';
import PaginationBar from '@/components/ui/PaginationBar';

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
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [q, setQ] = useState('');
  const [resultFilter, setResultFilter] = useState('all');
  const [entityFilter, setEntityFilter] = useState('all');

  const load = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    if (q.trim()) params.set('q', q.trim());
    if (resultFilter !== 'all') params.set('result', resultFilter);
    if (entityFilter !== 'all') params.set('entity', entityFilter);
    const res = await fetch(`/api/admin/audit?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
    }
  }, [q, resultFilter, entityFilter, page, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="space-y-1 border-b border-[#2d2620] pb-4">
        <p className="text-[10px] uppercase tracking-[0.26em] text-[#d4a853] font-medium">
          The Brass Ledger • Security Trail
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#f2eae0] tracking-tight flex items-center gap-2.5">
          <FileSearch className="w-6 h-6 text-[#d4a853]" /> Immutable Audit Logs
        </h1>
        <p className="text-xs text-[#968674]">{total} append-only records protected by PostgreSQL mutation-blocking trigger.</p>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <SearchInput
          variant="admin"
          value={q}
          onChange={(v) => {
            setPage(1);
            setQ(v);
          }}
          placeholder="Search action, actor, reason, target ID…"
          className="flex-1 min-w-[240px] max-w-md"
        />
        <select value={resultFilter} onChange={(e) => { setPage(1); setResultFilter(e.target.value); }} className="py-2 bg-transparent border-b border-[#3a3027] text-xs text-[#f2eae0] focus:outline-none">
          <option value="all">All Results</option>
          <option value="success">Success</option>
          <option value="denied">Denied</option>
          <option value="failure">Failure</option>
          <option value="conflict">Conflict</option>
        </select>
        <select value={entityFilter} onChange={(e) => { setPage(1); setEntityFilter(e.target.value); }} className="py-2 bg-transparent border-b border-[#3a3027] text-xs text-[#f2eae0] focus:outline-none">
          <option value="all">All Entities</option>
          <option value="scriptures">Scriptures</option>
          <option value="festivals">Festivals</option>
          <option value="puja_guides">Puja Guides</option>
          <option value="users">Users</option>
          <option value="ai_conversations">AI Conversations</option>
          <option value="bulk_jobs">Bulk Jobs</option>
        </select>
      </div>

      {/* Mobile Audit Cards */}
      <div className="md:hidden divide-y divide-[#2d2620] border-y border-[#2d2620]">
        {items.map((a) => (
          <div key={a.id} className="py-3.5 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[#e0b96a] truncate">{a.action}</span>
              <span className={`px-2 py-0.5 rounded text-[10px] uppercase shrink-0 ${
                a.result === 'success' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'
              }`}>{a.result}</span>
            </div>
            <p className="text-[#cec0af]">{a.actor_email || a.actor_type} • <span className="text-[#968674]">{a.target_entity}</span></p>
            {a.reason && <p className="text-[#a69684]">{a.reason}</p>}
            <p className="text-[11px] text-[#877867]">{new Date(a.created_at).toLocaleString()}</p>
          </div>
        ))}
      </div>

      <div className="hidden md:block border border-[#2d2620] bg-[#181411] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#110f0d] text-[#a69684] border-b border-[#2d2620]">
            <tr>
              <th className="p-3">Time</th>
              <th className="p-3">Actor</th>
              <th className="p-3">Action</th>
              <th className="p-3">Entity</th>
              <th className="p-3">Result</th>
              <th className="p-3">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2d2620]">
            {items.map((a) => (
              <tr key={a.id}>
                <td className="p-3 text-[#877867] whitespace-nowrap">{new Date(a.created_at).toLocaleString()}</td>
                <td className="p-3 text-[#f2eae0]">{a.actor_email || a.actor_type}</td>
                <td className="p-3 font-mono text-[#e0b96a]">{a.action}</td>
                <td className="p-3 text-[#a69684]">{a.target_entity}</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${
                    a.result === 'success' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'
                  }`}>
                    {a.result}
                  </span>
                </td>
                <td className="p-3 text-[#a69684] max-w-xs truncate">{a.reason || '—'}</td>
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
        storageKey="nd_admin_audit_ps"
        onPageChange={setPage}
        onPageSizeChange={(sz) => {
          setPageSize(sz);
          setPage(1);
        }}
      />
    </div>
  );
}
