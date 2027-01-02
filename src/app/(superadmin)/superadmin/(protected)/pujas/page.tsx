'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Flame, Plus, Trash2, X } from 'lucide-react';
import SearchInput from '@/components/ui/SearchInput';
import PaginationBar from '@/components/ui/PaginationBar';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

interface PujaRow {
  id: string;
  slug: string;
  title: string;
  deity: string;
  duration_minutes: number;
  difficulty: string;
  overview: string;
  publication_status: string;
  step_count: number;
}

export default function AdminPujasPage() {
  const [items, setItems] = useState<PujaRow[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [q, setQ] = useState('');
  const [difficulty, setDifficulty] = useState('all');
  const [sort, setSort] = useState<'title_asc' | 'duration_asc' | 'duration_desc'>('title_asc');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ slug: '', title: '', deity: '', durationMinutes: 30, difficulty: 'beginner', overview: '' });
  const [editing, setEditing] = useState<PujaRow | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      sort,
    });
    if (q.trim()) params.set('q', q.trim());
    if (difficulty !== 'all') params.set('difficulty', difficulty);
    const res = await fetch(`/api/admin/pujas?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setItems(d.items ?? []);
      setTotal(d.total ?? 0);
      setTotalPages(d.totalPages ?? 1);
    }
  }, [page, pageSize, sort, q, difficulty]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/pujas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const d = await res.json().catch(() => ({}));
    setMsg(res.ok ? `Created puja guide "${form.title}".` : d.error || 'Failed to create puja guide.');
    if (res.ok) {
      setForm({ slug: '', title: '', deity: '', durationMinutes: 30, difficulty: 'beginner', overview: '' });
      setShowCreate(false);
      void load();
    }
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch('/api/admin/pujas', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editing.id,
        title: editing.title,
        deity: editing.deity,
        durationMinutes: Number(editing.duration_minutes),
        difficulty: editing.difficulty,
        overview: editing.overview,
        publicationStatus: editing.publication_status,
      }),
    });
    const d = await res.json().catch(() => ({}));
    setMsg(res.ok ? `Updated "${editing.title}".` : d.error || 'Failed to update puja guide.');
    if (res.ok) {
      setEditing(null);
      void load();
    }
  };

  const del = async (id: string) => {
    await fetch(`/api/admin/pujas?id=${id}`, { method: 'DELETE' });
    setConfirmDeleteId(null);
    if (items.length === 1 && page > 1) setPage(page - 1);
    else void load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2d2620] pb-4">
        <div className="space-y-1">
          <p className="text-[10px] uppercase tracking-[0.26em] text-[#d4a853] font-medium">
            The Brass Ledger • Ritual Archive
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#f2eae0] flex items-center gap-2.5">
            <Flame className="w-6 h-6 text-[#d4a853]" /> Guided Puja Management
          </h1>
          <p className="text-xs text-[#968674]">{total} total puja guides</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="px-3.5 py-2 bg-[#d4a853] hover:bg-[#e2b866] text-[#14110e] text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> New Puja Guide
        </button>
      </div>

      {msg && <div role="status" className="border-l-2 border-[#d4a853] bg-[#d4a853]/10 px-4 py-2 text-xs text-[#f0e8dc]">{msg}</div>}

      {showCreate && (
        <form onSubmit={create} className="border border-[#2d2620] bg-[#181411] p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required placeholder="slug (e.g. durga-puja)" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
          <input required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
          <input required placeholder="Deity" value={form.deity} onChange={(e) => setForm({ ...form, deity: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
          <input type="number" min={5} max={360} value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
          <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]">
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="traditional">Traditional</option>
          </select>
          <button type="submit" className="px-4 py-2 bg-[#d4a853] text-[#14110e] text-xs font-semibold">Create Guide</button>
          <textarea required rows={2} placeholder="Overview" value={form.overview} onChange={(e) => setForm({ ...form, overview: e.target.value })} className="md:col-span-3 px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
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
          placeholder="Search puja guides…"
          className="flex-1 min-w-[220px] max-w-md"
        />
        <select value={difficulty} onChange={(e) => { setPage(1); setDifficulty(e.target.value); }} className="py-2 bg-transparent border-b border-[#3a3027] text-xs text-[#f2eae0]">
          <option value="all">All Levels</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="traditional">Traditional</option>
        </select>
        <select value={sort} onChange={(e) => { setPage(1); setSort(e.target.value as typeof sort); }} className="py-2 bg-transparent border-b border-[#3a3027] text-xs text-[#f2eae0]">
          <option value="title_asc">Title A–Z</option>
          <option value="duration_asc">Shortest First</option>
          <option value="duration_desc">Longest First</option>
        </select>
      </div>

      {/* Mobile Puja Record Views */}
      <div className="md:hidden divide-y divide-[#2d2620] border border-[#2d2620] bg-[#181411]">
        {items.map((p) => (
          <div key={p.id} className="p-4 flex items-center justify-between gap-3 text-xs">
            <div className="min-w-0 space-y-1">
              <div className="font-medium text-[#f2eae0] truncate">{p.title}</div>
              <div className="text-[11px] text-[#a69684]">
                {p.deity} • {p.duration_minutes} min • <span className="capitalize">{p.difficulty}</span> • {p.step_count} steps
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button type="button" onClick={() => setEditing(p)} aria-label={`Edit ${p.title}`} className="min-w-[40px] min-h-[40px] flex items-center justify-center border border-[#3a3027] text-[#cec0af] hover:text-[#d4a853]"><Edit3 className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => setConfirmDeleteId(p.id)} aria-label={`Delete ${p.title}`} className="min-w-[40px] min-h-[40px] flex items-center justify-center border border-red-500/40 text-red-400 hover:text-red-300"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden md:block border border-[#2d2620] bg-[#181411] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#110f0d] text-[#a69684] border-b border-[#2d2620]">
            <tr><th className="p-3">Title</th><th className="p-3">Deity</th><th className="p-3">Duration</th><th className="p-3">Difficulty</th><th className="p-3">Steps</th><th className="p-3">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-[#2d2620]">
            {items.map((p) => (
              <tr key={p.id}>
                <td className="p-3 text-[#f2eae0]">{p.title}</td>
                <td className="p-3 text-[#cec0af]">{p.deity}</td>
                <td className="p-3 text-[#a69684]">{p.duration_minutes} min</td>
                <td className="p-3 text-[#a69684] capitalize">{p.difficulty}</td>
                <td className="p-3 text-[#a69684]">{p.step_count}</td>
                <td className="p-3 flex items-center gap-2">
                  <button type="button" onClick={() => setEditing(p)} aria-label={`Edit ${p.title}`} className="text-[#cec0af] hover:text-[#d4a853]"><Edit3 className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setConfirmDeleteId(p.id)} aria-label={`Delete ${p.title}`} className="text-red-400 hover:text-red-300"><Trash2 className="w-3.5 h-3.5" /></button>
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
        storageKey="nd_admin_pujas_ps"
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
              <h2 className="text-sm font-semibold text-[#f2eae0]">Edit Puja Guide</h2>
              <button type="button" onClick={() => setEditing(null)} className="text-[#a69684] hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
            <div className="grid grid-cols-3 gap-2">
              <input required value={editing.deity} onChange={(e) => setEditing({ ...editing, deity: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              <input type="number" min={5} max={360} value={editing.duration_minutes} onChange={(e) => setEditing({ ...editing, duration_minutes: Number(e.target.value) })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              <select value={editing.difficulty} onChange={(e) => setEditing({ ...editing, difficulty: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]">
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="traditional">Traditional</option>
              </select>
            </div>
            <textarea required rows={3} value={editing.overview} onChange={(e) => setEditing({ ...editing, overview: e.target.value })} className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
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
        title="Delete puja guide?"
        description="This permanently removes the puja guide and its steps."
        confirmLabel="Delete"
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => confirmDeleteId && void del(confirmDeleteId)}
      />
    </div>
  );
}
