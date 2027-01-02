'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Edit3, Plus, Trash2, X } from 'lucide-react';
import SearchInput from '@/components/ui/SearchInput';
import PaginationBar from '@/components/ui/PaginationBar';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

interface FestivalRow {
  id: string;
  slug: string;
  name: string;
  festival_date: string;
  category: string;
  deity: string | null;
  tithi_name: string | null;
  description: string;
  publication_status: string;
}

export default function AdminPanchangPage() {
  const [festivals, setFestivals] = useState<FestivalRow[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState<'date_asc' | 'date_desc' | 'name_asc'>('date_asc');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ slug: '', name: '', festivalDate: '2027-11-15', category: 'festival', deity: '', tithiName: '', description: '' });
  const [editing, setEditing] = useState<FestivalRow | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      sort,
    });
    if (q.trim()) params.set('q', q.trim());
    if (category !== 'all') params.set('category', category);
    const res = await fetch(`/api/admin/festivals?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setFestivals(d.festivals ?? d.items ?? []);
      setTotal(d.total ?? 0);
      setTotalPages(d.totalPages ?? 1);
    }
  }, [page, pageSize, sort, q, category]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/festivals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const d = await res.json().catch(() => ({}));
    setMsg(res.ok ? 'Festival added.' : d.error || 'Failed to create festival.');
    if (res.ok) {
      setForm({ slug: '', name: '', festivalDate: '2027-11-15', category: 'festival', deity: '', tithiName: '', description: '' });
      setShowCreate(false);
      void load();
    }
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch('/api/admin/festivals', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editing.id,
        name: editing.name,
        festivalDate: editing.festival_date,
        category: editing.category,
        deity: editing.deity,
        tithiName: editing.tithi_name,
        description: editing.description,
        publicationStatus: editing.publication_status,
      }),
    });
    const d = await res.json().catch(() => ({}));
    setMsg(res.ok ? `Updated "${editing.name}".` : d.error || 'Failed to update festival.');
    if (res.ok) {
      setEditing(null);
      void load();
    }
  };

  const del = async (id: string) => {
    await fetch(`/api/admin/festivals?id=${id}`, { method: 'DELETE' });
    setConfirmDeleteId(null);
    if (festivals.length === 1 && page > 1) setPage(page - 1);
    else void load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2d2620] pb-4">
        <div className="space-y-1">
          <p className="text-[10px] uppercase tracking-[0.26em] text-[#d4a853] font-medium">
            The Brass Ledger • Calendar
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#f2eae0] flex items-center gap-2.5">
            <Calendar className="w-6 h-6 text-[#d4a853]" /> Panchang &amp; Festivals
          </h1>
          <p className="text-xs text-[#968674]">{total} total observances • Full CRUD with audit trail</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="px-3.5 py-2 bg-[#d4a853] hover:bg-[#e2b866] text-[#14110e] text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Add Festival
        </button>
      </div>

      {msg && <div role="status" className="border-l-2 border-[#d4a853] bg-[#d4a853]/10 px-4 py-2 text-xs text-[#f0e8dc]">{msg}</div>}

      {showCreate && (
        <form onSubmit={create} className="border border-[#2d2620] bg-[#181411] p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required placeholder="slug (lowercase-dashes)" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
          <input required placeholder="Festival Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
          <input required type="date" value={form.festivalDate} onChange={(e) => setForm({ ...form, festivalDate: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]">
            {['festival', 'ekadashi', 'pradosh', 'sankashti', 'purnima', 'amavasya', 'vrat', 'jayanti'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input placeholder="Deity" value={form.deity} onChange={(e) => setForm({ ...form, deity: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
          <input placeholder="Tithi" value={form.tithiName} onChange={(e) => setForm({ ...form, tithiName: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
          <input required placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="md:col-span-2 px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
          <button type="submit" className="px-4 py-2 bg-[#d4a853] text-[#14110e] text-xs font-semibold">Save Festival</button>
        </form>
      )}

      <div className="flex flex-wrap items-end gap-4">
        <SearchInput
          variant="admin"
          value={q}
          onChange={(v) => {
            setPage(1);
            setQ(v);
          }}
          placeholder="Search festivals, slug, deity, or tithi…"
          className="flex-1 min-w-[220px] max-w-md"
        />
        <select value={category} onChange={(e) => { setPage(1); setCategory(e.target.value); }} className="py-2 bg-transparent border-b border-[#3a3027] text-xs text-[#f2eae0]">
          <option value="all">All Categories</option>
          {['festival', 'ekadashi', 'pradosh', 'sankashti', 'purnima', 'amavasya', 'vrat', 'jayanti'].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select value={sort} onChange={(e) => { setPage(1); setSort(e.target.value as typeof sort); }} className="py-2 bg-transparent border-b border-[#3a3027] text-xs text-[#f2eae0]">
          <option value="date_asc">Earliest First</option>
          <option value="date_desc">Latest First</option>
          <option value="name_asc">Name A–Z</option>
        </select>
      </div>

      {/* Mobile Festival Record Views */}
      <div className="md:hidden divide-y divide-[#2d2620] border border-[#2d2620] bg-[#181411]">
        {festivals.map((f) => (
          <div key={f.id} className="p-4 flex items-center justify-between gap-3 text-xs">
            <div className="min-w-0 space-y-1">
              <div className="font-mono text-[11px] text-[#e0b96a]">{f.festival_date} • <span className="uppercase">{f.publication_status}</span></div>
              <div className="font-medium text-[#f2eae0] truncate">{f.name}</div>
              <div className="text-[11px] text-[#a69684] capitalize">{f.category}{f.tithi_name ? ` • ${f.tithi_name}` : ''}</div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button type="button" onClick={() => setEditing(f)} aria-label={`Edit ${f.name}`} className="min-w-[40px] min-h-[40px] flex items-center justify-center border border-[#3a3027] text-[#cec0af] hover:text-[#d4a853]"><Edit3 className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => setConfirmDeleteId(f.id)} aria-label={`Delete ${f.name}`} className="min-w-[40px] min-h-[40px] flex items-center justify-center border border-red-500/40 text-red-400 hover:text-red-300"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden md:block border border-[#2d2620] bg-[#181411] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#110f0d] text-[#a69684] border-b border-[#2d2620]">
            <tr>
              <th className="p-3">Date</th>
              <th className="p-3">Name</th>
              <th className="p-3">Category</th>
              <th className="p-3">Tithi</th>
              <th className="p-3">Status</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2d2620]">
            {festivals.map((f) => (
              <tr key={f.id}>
                <td className="p-3 font-mono text-[#e0b96a] whitespace-nowrap">{f.festival_date}</td>
                <td className="p-3 text-[#f2eae0]">{f.name}</td>
                <td className="p-3 text-[#a69684] capitalize">{f.category}</td>
                <td className="p-3 text-[#a69684]">{f.tithi_name || '—'}</td>
                <td className="p-3 uppercase text-[10px] text-[#cec0af]">{f.publication_status}</td>
                <td className="p-3 flex items-center gap-2">
                  <button type="button" onClick={() => setEditing(f)} aria-label={`Edit ${f.name}`} className="text-[#cec0af] hover:text-[#d4a853]"><Edit3 className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setConfirmDeleteId(f.id)} aria-label={`Delete ${f.name}`} className="text-red-400 hover:text-red-300"><Trash2 className="w-3.5 h-3.5" /></button>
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
        storageKey="nd_admin_festivals_ps"
        onPageChange={setPage}
        onPageSizeChange={(sz) => {
          setPageSize(sz);
          setPage(1);
        }}
      />

      {editing && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70" onClick={() => setEditing(null)}>
          <form onSubmit={saveEdit} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg border border-[#42372e] bg-[#181411] p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#f2eae0]">Edit Festival</h2>
              <button type="button" onClick={() => setEditing(null)} className="text-[#a69684] hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Name" className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
            <div className="grid grid-cols-2 gap-2">
              <input required type="date" value={editing.festival_date} onChange={(e) => setEditing({ ...editing, festival_date: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              <select value={editing.publication_status} onChange={(e) => setEditing({ ...editing, publication_status: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]">
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input value={editing.deity ?? ''} onChange={(e) => setEditing({ ...editing, deity: e.target.value })} placeholder="Deity" className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              <input value={editing.tithi_name ?? ''} onChange={(e) => setEditing({ ...editing, tithi_name: e.target.value })} placeholder="Tithi" className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
            </div>
            <textarea required rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="px-3 py-2 border border-[#42372e] text-xs text-[#cec0af]">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-[#d4a853] text-[#14110e] text-xs font-semibold">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        variant="admin"
        open={Boolean(confirmDeleteId)}
        title="Delete festival?"
        description="This permanently removes the festival record and writes an immutable audit entry."
        confirmLabel="Delete"
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => confirmDeleteId && void del(confirmDeleteId)}
      />
    </div>
  );
}
