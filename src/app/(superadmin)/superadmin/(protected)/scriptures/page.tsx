'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckSquare, Plus, RefreshCw, Square, Trash2 } from 'lucide-react';

interface ScriptureRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  deity: string | null;
  original_language: string;
  verification_status: string;
  publication_status: string;
  verse_count: number;
  version: number;
  updated_at: string;
}

export default function AdminScripturesPage() {
  const [items, setItems] = useState<ScriptureRow[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectAllFiltered, setSelectAllFiltered] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ slug: '', title: '', category: 'mantra', deity: '', originalLanguage: 'Sanskrit', summary: '' });

  const load = useCallback(async () => {
    const params = new URLSearchParams({ pageSize: '50' });
    if (search.trim()) params.set('q', search.trim());
    if (category !== 'all') params.set('category', category);
    const res = await fetch(`/api/admin/scriptures?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
    }
  }, [search, category]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleRow = (id: string) => {
    setSelectAllFiltered(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const togglePage = () => {
    setSelectAllFiltered(false);
    if (selectedIds.size === items.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(items.map((i) => i.id)));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/scriptures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, publicationStatus: 'draft', verificationStatus: 'draft' }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'Failed to create scripture');
      return;
    }
    setMsg(`Created draft scripture: ${form.title}`);
    setForm({ slug: '', title: '', category: 'mantra', deity: '', originalLanguage: 'Sanskrit', summary: '' });
    setShowCreate(false);
    load();
  };

  const togglePublish = async (row: ScriptureRow) => {
    const nextPub = row.publication_status === 'published' ? 'draft' : 'published';
    const res = await fetch(`/api/admin/scriptures/${row.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        publicationStatus: nextPub,
        verificationStatus: nextPub === 'published' ? 'published' : 'verified',
        expectedVersion: row.version,
      }),
    });
    const data = await res.json();
    if (res.status === 409) {
      setMsg(`Conflict (409): ${data.error}`);
    } else if (!res.ok) {
      setMsg(data.error || 'Update denied');
    } else {
      setMsg(`Updated '${row.title}' → ${nextPub}`);
    }
    load();
  };

  const runBulk = async (operationType: 'bulk_publish' | 'bulk_unpublish' | 'bulk_archive' | 'bulk_delete') => {
    const selectionSpec = selectAllFiltered
      ? { mode: 'filter', filters: { search: search.trim() || undefined, category: category !== 'all' ? category : undefined } }
      : { mode: 'ids', ids: Array.from(selectedIds) };

    const res = await fetch('/api/admin/bulk/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        operationType,
        targetEntity: 'scriptures',
        selectionSpec,
        chunkSize: 50,
        runImmediately: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'Bulk job rejected');
      return;
    }
    setMsg(`Bulk job ${data.job.status}: ${data.job.succeeded_count} succeeded, ${data.job.failed_count} failed.`);
    setSelectedIds(new Set());
    setSelectAllFiltered(false);
    load();
  };

  const selectionCount = selectAllFiltered ? total : selectedIds.size;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-white">Scriptures Management</h1>
          <p className="text-xs text-slate-400">{total} total records • Optimistic locking & verification workflow enabled</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={load} className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs inline-flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button type="button" onClick={() => setShowCreate(!showCreate)} className="px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> New Scripture
          </button>
        </div>
      </div>

      {msg && (
        <div role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          {msg}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-xl border border-slate-800 bg-slate-900 p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required placeholder="Slug (e.g. shiva-tandava)" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs" />
          <input required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs" />
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs">
            <option value="chalisa">Chalisa</option>
            <option value="stotram">Stotram</option>
            <option value="mantra">Mantra</option>
            <option value="aarti">Aarti</option>
            <option value="bhagavad_gita">Bhagavad Gita</option>
            <option value="upanishads">Upanishads</option>
            <option value="suktam">Suktam</option>
          </select>
          <input placeholder="Deity" value={form.deity} onChange={(e) => setForm({ ...form, deity: e.target.value })} className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs" />
          <input placeholder="Language" value={form.originalLanguage} onChange={(e) => setForm({ ...form, originalLanguage: e.target.value })} className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold">Create Draft</button>
        </form>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search scriptures…"
          className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs min-w-[220px]"
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs">
          <option value="all">All Categories</option>
          <option value="chalisa">Chalisa</option>
          <option value="stotram">Stotram</option>
          <option value="mantra">Mantra</option>
          <option value="aarti">Aarti</option>
          <option value="bhagavad_gita">Bhagavad Gita</option>
          <option value="upanishads">Upanishads</option>
        </select>
      </div>

      {/* Bulk Selection Bar */}
      {selectionCount > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-amber-200">
              {selectAllFiltered ? `All ${total} filtered records selected` : `${selectedIds.size} selected on page`}
            </span>
            {!selectAllFiltered && total > items.length && (
              <button type="button" onClick={() => setSelectAllFiltered(true)} className="underline text-amber-300">
                Select all {total} matching records
              </button>
            )}
            <button type="button" onClick={() => { setSelectedIds(new Set()); setSelectAllFiltered(false); }} className="text-slate-300 underline">
              Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => runBulk('bulk_publish')} className="px-2.5 py-1 rounded bg-emerald-600 text-white">Bulk Publish</button>
            <button type="button" onClick={() => runBulk('bulk_unpublish')} className="px-2.5 py-1 rounded bg-slate-700 text-white">Unpublish</button>
            <button type="button" onClick={() => runBulk('bulk_archive')} className="px-2.5 py-1 rounded bg-slate-700 text-white">Archive</button>
            <button type="button" onClick={() => runBulk('bulk_delete')} className="px-2.5 py-1 rounded bg-red-600 text-white inline-flex items-center gap-1"><Trash2 className="w-3 h-3" /> Delete</button>
          </div>
        </div>
      )}

      {/* Responsive Table */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
            <tr>
              <th className="p-3 w-10">
                <button type="button" onClick={togglePage} aria-label="Select current page">
                  {selectedIds.size === items.length && items.length > 0 ? <CheckSquare className="w-4 h-4 text-amber-400" /> : <Square className="w-4 h-4" />}
                </button>
              </th>
              <th className="p-3">Title & Slug</th>
              <th className="p-3">Category</th>
              <th className="p-3">Language</th>
              <th className="p-3">Verses</th>
              <th className="p-3">Status</th>
              <th className="p-3">Ver</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {items.map((row) => (
              <tr key={row.id} className="hover:bg-slate-800/40">
                <td className="p-3">
                  <button type="button" onClick={() => toggleRow(row.id)} aria-label={`Select ${row.title}`}>
                    {selectedIds.has(row.id) || selectAllFiltered ? <CheckSquare className="w-4 h-4 text-amber-400" /> : <Square className="w-4 h-4 text-slate-500" />}
                  </button>
                </td>
                <td className="p-3">
                  <div className="font-medium text-white">{row.title}</div>
                  <div className="text-[11px] font-mono text-slate-500">{row.slug}</div>
                </td>
                <td className="p-3 text-slate-300 capitalize">{row.category.replace('_', ' ')}</td>
                <td className="p-3 text-slate-300">{row.original_language}</td>
                <td className="p-3 text-slate-300">{row.verse_count}</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${
                    row.publication_status === 'published' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-700 text-slate-300'
                  }`}>
                    {row.publication_status}
                  </span>
                </td>
                <td className="p-3 font-mono text-slate-500">v{row.version}</td>
                <td className="p-3">
                  <button
                    type="button"
                    onClick={() => togglePublish(row)}
                    className="px-2.5 py-1 rounded border border-slate-700 hover:border-amber-500/50 text-slate-200"
                  >
                    {row.publication_status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
