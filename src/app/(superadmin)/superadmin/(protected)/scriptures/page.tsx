'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckSquare, Edit3, Plus, RefreshCw, Square, Trash2, X } from 'lucide-react';
import SearchInput from '@/components/ui/SearchInput';
import PaginationBar from '@/components/ui/PaginationBar';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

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
  trans_en?: number;
  trans_hi?: number;
  trans_hinglish?: number;
  trans_sa?: number;
  ai_assisted_count?: number;
  version: number;
  updated_at: string;
}

interface ReviewItem {
  translation_id: string;
  verse_number: number;
  section_title: string | null;
  original_text: string;
  language_code: string;
  full_meaning: string;
  provenance: string;
}

export default function AdminScripturesPage() {
  const [items, setItems] = useState<ScriptureRow[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [sort, setSort] = useState<'updated_desc' | 'title_asc' | 'title_desc' | 'verses_desc' | 'status_asc'>('updated_desc');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [reviewFilter, setReviewFilter] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectAllFiltered, setSelectAllFiltered] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ slug: '', title: '', category: 'mantra', deity: '', originalLanguage: 'Sanskrit', summary: '' });
  const [editingScripture, setEditingScripture] = useState<ScriptureRow | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editorId, setEditorId] = useState<string | null>(null);
  const [editorTitle, setEditorTitle] = useState('');
  const [existingVerses, setExistingVerses] = useState<Array<{ id: string; verse_number: number; section_title: string | null; original_text: string; iast: string | null; provenance: string; meanings: Record<string, string> }>>([]);
  const [verseForm, setVerseForm] = useState({ verseNumber: 1, sectionTitle: '', originalText: '', iast: '', meaningEn: '', meaningHi: '', meaningHinglish: '', meaningSa: '', provenance: 'editorial_reviewed' });
  const [previewModal, setPreviewModal] = useState<{ affectedCount: number; warnings: string[]; requiresDualApproval: boolean } | null>(null);
  const [reviewScripture, setReviewScripture] = useState<{ id: string; title: string } | null>(null);
  const [reviewItems, setReviewItems] = useState<ReviewItem[]>([]);

  const load = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      sort,
    });
    if (search.trim()) params.set('q', search.trim());
    if (category !== 'all') params.set('category', category);
    if (reviewFilter) params.set('review', 'ai_assisted');
    const res = await fetch(`/api/admin/scriptures?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
    }
  }, [search, category, reviewFilter, page, pageSize, sort]);

  const openReviewQueue = async (row: ScriptureRow) => {
    setReviewScripture({ id: row.id, title: row.title });
    const res = await fetch(`/api/admin/scriptures/${row.id}/translations?provenance=ai_assisted`);
    if (res.ok) {
      const data = await res.json();
      setReviewItems(data.items ?? []);
    } else {
      setReviewItems([]);
    }
  };

  const updateTranslationProvenance = async (
    item: ReviewItem,
    nextProvenance: 'editorial_reviewed' | 'traditional_verified'
  ) => {
    if (!reviewScripture) return;
    const res = await fetch(`/api/admin/scriptures/${reviewScripture.id}/translations`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ translationId: item.translation_id, provenance: nextProvenance }),
    });
    if (res.ok) {
      setReviewItems((prev) => prev.filter((x) => x.translation_id !== item.translation_id));
      setMsg(`Promoted verse #${item.verse_number} (${item.language_code}) → ${nextProvenance}`);
      load();
    } else {
      const data = await res.json().catch(() => ({}));
      setMsg(data.error || 'Could not update translation provenance');
    }
  };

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

  const openVerseEditor = async (row: ScriptureRow) => {
    setEditorId(row.id);
    setEditorTitle(row.title);
    setVerseForm({ verseNumber: (row.verse_count || 0) + 1, sectionTitle: '', originalText: '', iast: '', meaningEn: '', meaningHi: '', meaningHinglish: '', meaningSa: '', provenance: 'editorial_reviewed' });
    const res = await fetch(`/api/admin/scriptures/${row.id}/verses`);
    if (res.ok) {
      const d = await res.json();
      setExistingVerses(d.items ?? []);
    } else {
      setExistingVerses([]);
    }
  };

  const deleteVerse = async (verseId: string) => {
    if (!editorId) return;
    const res = await fetch(`/api/admin/scriptures/${editorId}/verses?verseId=${encodeURIComponent(verseId)}`, { method: 'DELETE' });
    if (res.ok) {
      setExistingVerses((prev) => prev.filter((v) => v.id !== verseId));
      setMsg('Verse deleted.');
      void load();
    }
  };

  const saveEditScripture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingScripture) return;
    const res = await fetch(`/api/admin/scriptures/${editingScripture.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: editingScripture.title,
        category: editingScripture.category,
        deity: editingScripture.deity,
        originalLanguage: editingScripture.original_language,
        expectedVersion: editingScripture.version,
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.status === 409) setMsg(`Conflict (409): ${d.error}`);
    else if (!res.ok) setMsg(d.error || 'Could not update scripture');
    else {
      setMsg(`Updated '${editingScripture.title}'.`);
      setEditingScripture(null);
      void load();
    }
  };

  const deleteScripture = async (id: string) => {
    const res = await fetch(`/api/admin/scriptures/${id}`, { method: 'DELETE' });
    setConfirmDeleteId(null);
    if (res.ok) {
      setMsg('Scripture deleted.');
      if (items.length === 1 && page > 1) setPage(page - 1);
      else void load();
    } else {
      const d = await res.json().catch(() => ({}));
      setMsg(d.error || 'Delete denied');
    }
  };

  const saveVerse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorId) return;
    const res = await fetch(`/api/admin/scriptures/${editorId}/verses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(verseForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'Failed to save verse');
      return;
    }
    setMsg(`Saved verse #${verseForm.verseNumber} to '${editorTitle}'`);
    setEditorId(null);
    load();
  };

  const requestDeletePreview = async () => {
    const selectionSpec = selectAllFiltered
      ? { mode: 'filter', filters: { search: search.trim() || undefined, category: category !== 'all' ? category : undefined } }
      : { mode: 'ids', ids: Array.from(selectedIds) };
    const res = await fetch('/api/admin/bulk/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetEntity: 'scriptures', operationType: 'bulk_delete', selectionSpec }),
    });
    const data = await res.json();
    if (res.ok && data.preview) setPreviewModal(data.preview);
    else setMsg(data.error || 'Preview denied');
  };

  const runBulk = async (operationType: 'bulk_publish' | 'bulk_unpublish' | 'bulk_archive' | 'bulk_delete') => {
    setPreviewModal(null);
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
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2d2620] pb-4">
        <div className="space-y-1">
          <p className="text-[10px] uppercase tracking-[0.26em] text-[#d4a853] font-medium">
            The Brass Ledger • Verified Archive
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#f2eae0] tracking-tight">
            Scriptures Management
          </h1>
          <p className="text-xs text-[#968674]">{total} total records • Optimistic locking & verification workflow enabled</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={load} className="px-3 py-2 border border-[#42372e] bg-[#181411] hover:border-[#d4a853]/60 text-xs text-[#e0d3c2] inline-flex items-center gap-1.5 transition-colors">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button type="button" onClick={() => setShowCreate(!showCreate)} className="px-3.5 py-2 bg-[#d4a853] hover:bg-[#e2b866] text-[#14110e] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors">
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

      {/* Search, Filter & Sort */}
      <div className="flex flex-wrap items-end gap-3">
        <SearchInput
          variant="admin"
          value={search}
          onChange={(v) => {
            setPage(1);
            setSearch(v);
          }}
          placeholder="Search scriptures…"
          className="flex-1 min-w-[220px] max-w-md"
        />
        <select value={category} onChange={(e) => { setPage(1); setCategory(e.target.value); }} className="px-3 py-2 bg-transparent border-b border-[#3a3027] text-xs text-[#f2eae0]">
          <option value="all">All Categories</option>
          <option value="chalisa">Chalisa</option>
          <option value="stotram">Stotram</option>
          <option value="mantra">Mantra</option>
          <option value="aarti">Aarti</option>
          <option value="bhagavad_gita">Bhagavad Gita</option>
          <option value="upanishads">Upanishads</option>
        </select>
        <select value={sort} onChange={(e) => { setPage(1); setSort(e.target.value as typeof sort); }} className="px-3 py-2 bg-transparent border-b border-[#3a3027] text-xs text-[#f2eae0]">
          <option value="updated_desc">Recently Updated</option>
          <option value="title_asc">Title A–Z</option>
          <option value="title_desc">Title Z–A</option>
          <option value="verses_desc">Most Verses</option>
          <option value="status_asc">By Status</option>
        </select>
        <button
          type="button"
          onClick={() => {
            setPage(1);
            setReviewFilter((v) => !v);
          }}
          className={`px-3 py-2 rounded-lg border text-xs font-medium transition ${
            reviewFilter
              ? 'border-amber-500 bg-amber-500/20 text-amber-200'
              : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-amber-500/50'
          }`}
        >
          {reviewFilter ? 'Showing AI Review Queue' : 'AI Review Queue'}
        </button>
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
            <button type="button" onClick={requestDeletePreview} className="px-2.5 py-1 rounded bg-red-600 text-white inline-flex items-center gap-1"><Trash2 className="w-3 h-3" /> Delete</button>
          </div>
        </div>
      )}

      {/* Responsive Mobile Record Cards */}
      <div className="md:hidden space-y-3">
        {items.map((row) => (
          <div key={row.id} className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <button type="button" onClick={() => toggleRow(row.id)} aria-label={`Select ${row.title}`} className="mt-0.5 shrink-0">
                  {selectedIds.has(row.id) || selectAllFiltered ? <CheckSquare className="w-4 h-4 text-amber-400" /> : <Square className="w-4 h-4 text-slate-500" />}
                </button>
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">{row.title}</div>
                  <div className="text-[11px] font-mono text-slate-500 truncate">{row.slug} • v{row.version}</div>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] uppercase shrink-0 ${
                row.publication_status === 'published' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-700 text-slate-300'
              }`}>
                {row.publication_status}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
              {([['EN', row.trans_en ?? 0], ['HI', row.trans_hi ?? 0], ['HGL', row.trans_hinglish ?? 0], ['SA', row.trans_sa ?? 0]] as const).map(([lbl, cnt]) => (
                <span key={lbl} className={`px-1.5 py-0.5 rounded border ${
                  row.verse_count > 0 && cnt >= row.verse_count
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : cnt > 0
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                      : 'border-slate-700 bg-slate-950 text-slate-500'
                }`}>{lbl} {cnt}/{row.verse_count}</span>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-800/70">
              <button type="button" onClick={() => openVerseEditor(row)} className="px-3 py-1.5 rounded border border-slate-700 text-slate-200 inline-flex items-center gap-1">
                <Edit3 className="w-3 h-3" /> Verses
              </button>
              {(row.ai_assisted_count ?? 0) > 0 && (
                <button type="button" onClick={() => openReviewQueue(row)} className="px-3 py-1.5 rounded border border-amber-500/40 bg-amber-500/15 text-amber-200">
                  Review ({row.ai_assisted_count})
                </button>
              )}
              <button type="button" onClick={() => togglePublish(row)} className="px-3 py-1.5 rounded border border-slate-700 text-slate-200">
                {row.publication_status === 'published' ? 'Unpublish' : 'Publish'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block rounded-xl border border-slate-800 bg-slate-900 overflow-x-auto">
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
              <th className="p-3">Translations</th>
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
                  <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                    {([['EN', row.trans_en ?? 0], ['HI', row.trans_hi ?? 0], ['HGL', row.trans_hinglish ?? 0], ['SA', row.trans_sa ?? 0]] as const).map(([lbl, cnt]) => {
                      const complete = row.verse_count > 0 && cnt >= row.verse_count;
                      const partial = cnt > 0 && !complete;
                      return (
                        <span
                          key={lbl}
                          title={`${lbl}: ${cnt}/${row.verse_count}`}
                          className={`px-1.5 py-0.5 rounded border ${
                            complete
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                              : partial
                                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                : 'border-slate-700 bg-slate-950 text-slate-500'
                          }`}
                        >
                          {lbl} {cnt}
                        </span>
                      );
                    })}
                  </div>
                </td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${
                    row.publication_status === 'published' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-700 text-slate-300'
                  }`}>
                    {row.publication_status}
                  </span>
                </td>
                <td className="p-3 font-mono text-slate-500">v{row.version}</td>
                <td className="p-3 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => openVerseEditor(row)}
                    className="px-2 py-1 rounded border border-slate-700 hover:border-amber-500/50 text-slate-200 inline-flex items-center gap-1"
                  >
                    <Edit3 className="w-3 h-3" /> Verses
                  </button>
                  {(row.ai_assisted_count ?? 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => openReviewQueue(row)}
                      className="px-2 py-1 rounded border border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 text-[11px]"
                    >
                      Review ({row.ai_assisted_count})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingScripture(row)}
                    className="px-2 py-1 rounded border border-slate-700 hover:border-amber-500/50 text-slate-200"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePublish(row)}
                    className="px-2.5 py-1 rounded border border-slate-700 hover:border-amber-500/50 text-slate-200"
                  >
                    {row.publication_status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(row.id)}
                    aria-label={`Delete ${row.title}`}
                    className="px-2 py-1 rounded border border-red-500/40 text-red-400 hover:text-red-300"
                  >
                    <Trash2 className="w-3 h-3" />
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
        storageKey="nd_admin_scriptures_ps"
        onPageChange={setPage}
        onPageSizeChange={(sz) => {
          setPageSize(sz);
          setPage(1);
        }}
      />

      {/* Verse Editorial Drawer */}
      {editorId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Manage Verses — {editorTitle}</h2>
              <button type="button" onClick={() => setEditorId(null)} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            {existingVerses.length > 0 && (
              <div className="max-h-40 overflow-y-auto divide-y divide-slate-800 border border-slate-800 rounded-lg">
                {existingVerses.map((v) => (
                  <div key={v.id} className="p-2 flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setVerseForm({
                          verseNumber: v.verse_number,
                          sectionTitle: v.section_title ?? '',
                          originalText: v.original_text,
                          iast: v.iast ?? '',
                          meaningEn: v.meanings?.en ?? '',
                          meaningHi: v.meanings?.hi ?? '',
                          meaningHinglish: v.meanings?.hinglish ?? '',
                          meaningSa: v.meanings?.sa ?? '',
                          provenance: v.provenance,
                        })
                      }
                      className="text-left truncate flex-1 hover:text-amber-300"
                    >
                      <strong>#{v.verse_number}</strong> {v.original_text.slice(0, 60)}
                    </button>
                    <button type="button" onClick={() => deleteVerse(v.id)} aria-label={`Delete verse ${v.verse_number}`} className="text-red-400 p-1">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <form onSubmit={saveVerse} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min={1} required value={verseForm.verseNumber} onChange={(e) => setVerseForm({ ...verseForm, verseNumber: Number(e.target.value) })} placeholder="Verse #" className="px-3 py-2 rounded bg-slate-950 border border-slate-700 text-xs" />
                <input value={verseForm.sectionTitle} onChange={(e) => setVerseForm({ ...verseForm, sectionTitle: e.target.value })} placeholder="Section (e.g. Chaupai 1)" className="px-3 py-2 rounded bg-slate-950 border border-slate-700 text-xs" />
              </div>
              <textarea required rows={3} value={verseForm.originalText} onChange={(e) => setVerseForm({ ...verseForm, originalText: e.target.value })} placeholder="Original Devanagari text" className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-xs" />
              <textarea rows={2} value={verseForm.iast} onChange={(e) => setVerseForm({ ...verseForm, iast: e.target.value })} placeholder="IAST Transliteration" className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-xs" />
              <textarea rows={2} value={verseForm.meaningEn} onChange={(e) => setVerseForm({ ...verseForm, meaningEn: e.target.value })} placeholder="English Meaning" className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-xs" />
              <textarea rows={2} value={verseForm.meaningHi} onChange={(e) => setVerseForm({ ...verseForm, meaningHi: e.target.value })} placeholder="Hindi Meaning (देवनागरी)" className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-xs" />
              <textarea rows={2} value={verseForm.meaningHinglish} onChange={(e) => setVerseForm({ ...verseForm, meaningHinglish: e.target.value })} placeholder="Hinglish Meaning (Roman script)" className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-xs" />
              <textarea rows={2} value={verseForm.meaningSa} onChange={(e) => setVerseForm({ ...verseForm, meaningSa: e.target.value })} placeholder="Sanskrit Explanation (संस्कृतम्)" className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-xs" />
              <select value={verseForm.provenance} onChange={(e) => setVerseForm({ ...verseForm, provenance: e.target.value })} aria-label="Translation provenance" className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-xs">
                <option value="traditional_verified">Traditional Verified</option>
                <option value="editorial_reviewed">Editorial Reviewed</option>
                <option value="ai_assisted">AI-Assisted (requires review)</option>
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditorId(null)} className="px-3 py-2 rounded bg-slate-800 text-xs">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded bg-amber-500 text-slate-950 text-xs font-semibold">Save Verse</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Scripture Metadata Modal */}
      {editingScripture && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70" onClick={() => setEditingScripture(null)}>
          <form onSubmit={saveEditScripture} onClick={(e) => e.stopPropagation()} className="w-full max-w-md border border-[#42372e] bg-[#181411] p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#f2eae0]">Edit Scripture (v{editingScripture.version})</h2>
              <button type="button" onClick={() => setEditingScripture(null)} className="text-[#a69684]"><X className="w-4 h-4" /></button>
            </div>
            <input required value={editingScripture.title} onChange={(e) => setEditingScripture({ ...editingScripture, title: e.target.value })} className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
            <div className="grid grid-cols-2 gap-2">
              <input value={editingScripture.deity ?? ''} onChange={(e) => setEditingScripture({ ...editingScripture, deity: e.target.value })} placeholder="Deity" className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              <input value={editingScripture.original_language} onChange={(e) => setEditingScripture({ ...editingScripture, original_language: e.target.value })} placeholder="Language" className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingScripture(null)} className="px-3 py-2 border border-[#42372e] text-xs text-[#cec0af]">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-[#d4a853] text-[#14110e] text-xs font-semibold">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        variant="admin"
        open={Boolean(confirmDeleteId)}
        title="Delete scripture?"
        description="This permanently removes the scripture and all its verses. An immutable audit record will be logged."
        confirmLabel="Delete"
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => confirmDeleteId && void deleteScripture(confirmDeleteId)}
      />

      {/* Bulk Delete Dry-Run Preview Modal */}
      {previewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
          <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-slate-900 p-6 space-y-4">
            <h2 className="text-base font-semibold text-white">Confirm Bulk Delete</h2>
            <p className="text-xs text-slate-300">
              Affected scriptures: <strong className="text-red-300">{previewModal.affectedCount}</strong>
            </p>
            {previewModal.warnings.map((w, i) => (
              <p key={i} className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded p-2">{w}</p>
            ))}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPreviewModal(null)} className="px-3 py-2 rounded bg-slate-800 text-xs">Cancel</button>
              <button type="button" onClick={() => runBulk('bulk_delete')} className="px-4 py-2 rounded bg-red-600 text-white text-xs font-semibold">
                {previewModal.requiresDualApproval ? 'Submit for Dual Approval' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI-Assisted Translation Review Queue Modal */}
      {reviewScripture && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="w-full max-w-3xl max-h-[85vh] rounded-2xl border border-amber-500/30 bg-slate-900 p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  AI-Assisted Translation Review — {reviewScripture.title}
                </h2>
                <p className="text-[11px] text-slate-400">
                  {reviewItems.length} draft(s) awaiting human review. Only approved entries are promoted.
                </p>
              </div>
              <button type="button" onClick={() => setReviewScripture(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {reviewItems.length === 0 ? (
                <p className="text-xs text-emerald-300 py-6 text-center">
                  All drafts for this scripture have been reviewed.
                </p>
              ) : (
                reviewItems.map((it) => (
                  <div key={it.translation_id} className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-amber-300">
                        Verse #{it.verse_number} {it.section_title ? `• ${it.section_title}` : ''} — {it.language_code.toUpperCase()}
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateTranslationProvenance(it, 'editorial_reviewed')}
                          className="px-2.5 py-1 rounded bg-sky-600/25 border border-sky-500/40 text-sky-200 hover:bg-sky-600/40"
                        >
                          Approve (Editorial)
                        </button>
                        <button
                          type="button"
                          onClick={() => updateTranslationProvenance(it, 'traditional_verified')}
                          className="px-2.5 py-1 rounded bg-emerald-600/25 border border-emerald-500/40 text-emerald-200 hover:bg-emerald-600/40"
                        >
                          Verify (Scholar)
                        </button>
                      </div>
                    </div>
                    <p className="text-slate-400 whitespace-pre-line">{it.original_text}</p>
                    <p className="text-slate-100 leading-relaxed border-t border-slate-800 pt-2">{it.full_meaning}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
