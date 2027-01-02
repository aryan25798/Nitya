'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckSquare,
  Edit3,
  Music,
  Plus,
  RefreshCw,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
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
  audio_count?: number;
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

interface AudioAssetRow {
  id: string;
  title: string;
  artist_or_reciter: string | null;
  audio_url: string | null;
  duration_seconds: number;
  license_type: string;
}

interface OrphanReport {
  checkedAt: string;
  totalIssues: number;
  counts: {
    nityaEntriesWithDeletedScriptureSlug: number;
    playlistItemsWithNullScripture: number;
    routineStepsWithMissingScripture: number;
    bookmarksWithDeletedScripture: number;
    readingHistoryWithDeletedScripture: number;
    publishedScripturesWithoutVerses: number;
    staleIncompleteBulkJobs: number;
  };
}

const ALL_CATEGORIES = [
  ['chalisa', 'Chalisa'],
  ['stotram', 'Stotram'],
  ['suktam', 'Suktam'],
  ['aarti', 'Aarti'],
  ['mantra', 'Mantra'],
  ['upanishads', 'Upanishads'],
  ['bhagavad_gita', 'Bhagavad Gita'],
  ['ramayana', 'Ramayana'],
  ['mahabharata', 'Mahabharata'],
  ['vrat_katha', 'Vrat Katha'],
  ['puja_vidhi', 'Puja Vidhi'],
  ['festival', 'Festival Collection'],
  ['other', 'Other'],
] as const;

function autoSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

const INITIAL_CREATE_FORM = {
  title: '',
  slug: '',
  subtitle: '',
  category: 'mantra',
  deity: '',
  originalLanguage: 'Sanskrit',
  primaryScript: 'Devanagari',
  durationMinutes: 5,
  copyrightInfo: 'Public Domain / Traditional Heritage',
  sourceName: '',
  summary: '',
  publicationStatus: 'draft' as 'draft' | 'published',
  verificationStatus: 'draft' as 'draft' | 'verified' | 'published',
  originalText: '',
  iast: '',
  meaningEn: '',
  meaningHi: '',
  meaningHinglish: '',
  meaningSa: '',
  audioTitle: '',
  audioUrl: '',
};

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
  const [msg, setMsg] = useState<{ text: string; tone?: 'info' | 'error' | 'ok' } | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [submittingCreate, setSubmittingCreate] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [form, setForm] = useState(INITIAL_CREATE_FORM);
  const [editingScripture, setEditingScripture] = useState<ScriptureRow | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editorId, setEditorId] = useState<string | null>(null);
  const [editorTitle, setEditorTitle] = useState('');
  const [existingVerses, setExistingVerses] = useState<Array<{ id: string; verse_number: number; section_title: string | null; original_text: string; iast: string | null; provenance: string; meanings: Record<string, string> }>>([]);
  const [verseForm, setVerseForm] = useState({ verseNumber: 1, sectionTitle: '', originalText: '', iast: '', meaningEn: '', meaningHi: '', meaningHinglish: '', meaningSa: '', provenance: 'editorial_reviewed' });
  const [audioTarget, setAudioTarget] = useState<{ id: string; title: string } | null>(null);
  const [audioAssets, setAudioAssets] = useState<AudioAssetRow[]>([]);
  const [audioForm, setAudioForm] = useState({ title: '', artistOrReciter: '', audioUrl: '', durationSeconds: 0 });
  const [integrityReport, setIntegrityReport] = useState<OrphanReport | null>(null);
  const [showIntegrity, setShowIntegrity] = useState(false);
  const [previewModal, setPreviewModal] = useState<{ affectedCount: number; warnings: string[]; requiresDualApproval: boolean } | null>(null);
  const [reviewScripture, setReviewScripture] = useState<{ id: string; title: string } | null>(null);
  const [reviewItems, setReviewItems] = useState<ReviewItem[]>([]);

  const notify = (text: string, tone: 'info' | 'error' | 'ok' = 'info') => setMsg({ text, tone });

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

  useEffect(() => {
    void load();
  }, [load]);

  const handlePrayerFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/scriptures/parse-file', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || 'Could not parse uploaded prayer file.', 'error');
        return;
      }
      setForm((prev) => ({
        ...prev,
        title: prev.title || data.title || '',
        slug: slugTouched ? prev.slug : autoSlug(prev.title || data.title || ''),
        category: data.category || prev.category,
        deity: data.deity || prev.deity,
        originalLanguage: data.originalLanguage || prev.originalLanguage,
        summary: data.summary || prev.summary,
        originalText: data.originalText || prev.originalText,
      }));
      notify(`Parsed "${data.filename}" (${(data.verses ?? []).length} verse block(s)). Review and click Save Prayer.`, 'ok');
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingCreate) return;
    setSubmittingCreate(true);
    try {
      const verses = form.originalText.trim()
        ? form.originalText
            .replace(/\r\n/g, '\n')
            .split(/\n{2,}/)
            .map((t) => t.trim())
            .filter(Boolean)
            .map((text, idx) => ({
              verseNumber: idx + 1,
              originalText: text,
              iast: idx === 0 ? form.iast.trim() || undefined : undefined,
              meaningEn: idx === 0 ? form.meaningEn.trim() || undefined : undefined,
              meaningHi: idx === 0 ? form.meaningHi.trim() || undefined : undefined,
              meaningHinglish: idx === 0 ? form.meaningHinglish.trim() || undefined : undefined,
              meaningSa: idx === 0 ? form.meaningSa.trim() || undefined : undefined,
              provenance: 'editorial_reviewed' as const,
            }))
        : [];

      const payload: Record<string, unknown> = {
        title: form.title.trim(),
        slug: form.slug.trim() || autoSlug(form.title),
        subtitle: form.subtitle.trim() || undefined,
        category: form.category,
        deity: form.deity.trim() || undefined,
        originalLanguage: form.originalLanguage.trim() || 'Sanskrit',
        primaryScript: form.primaryScript.trim() || 'Devanagari',
        durationMinutes: Number(form.durationMinutes) || 5,
        copyrightInfo: form.copyrightInfo.trim() || 'Public Domain / Traditional Heritage',
        sourceName: form.sourceName.trim() || undefined,
        summary: form.summary.trim() || undefined,
        publicationStatus: form.publicationStatus,
        verificationStatus: form.publicationStatus === 'published' ? 'published' : form.verificationStatus,
        verses,
      };

      if (form.audioUrl.trim()) {
        payload.audioAsset = {
          title: form.audioTitle.trim() || `${form.title.trim()} Audio`,
          audioUrl: form.audioUrl.trim(),
          durationSeconds: 0,
        };
      }

      const res = await fetch('/api/admin/scriptures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || 'Failed to create prayer. Your entered values have been preserved.', 'error');
        return;
      }
      notify(
        `Saved "${data.scripture?.title || form.title}" (${data.verseCount ?? 0} verse(s), status: ${form.publicationStatus}).`,
        'ok'
      );
      setForm(INITIAL_CREATE_FORM);
      setSlugTouched(false);
      setShowCreate(false);
      setPage(1);
      await load();
    } finally {
      setSubmittingCreate(false);
    }
  };

  const openAudioModal = async (row: ScriptureRow) => {
    setAudioTarget({ id: row.id, title: row.title });
    const res = await fetch(`/api/admin/scriptures/${row.id}/audio`);
    if (res.ok) {
      const d = await res.json();
      setAudioAssets(d.items ?? []);
    } else {
      setAudioAssets([]);
    }
  };

  const addAudioAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!audioTarget) return;
    const res = await fetch(`/api/admin/scriptures/${audioTarget.id}/audio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(audioForm),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      notify(d.error || 'Could not add audio asset.', 'error');
      return;
    }
    setAudioAssets((prev) => [d.item, ...prev]);
    setAudioForm({ title: '', artistOrReciter: '', audioUrl: '', durationSeconds: 0 });
    notify('Audio asset linked.', 'ok');
    void load();
  };

  const deleteAudioAsset = async (audioId: string) => {
    if (!audioTarget) return;
    const res = await fetch(`/api/admin/scriptures/${audioTarget.id}/audio?audioId=${encodeURIComponent(audioId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setAudioAssets((prev) => prev.filter((a) => a.id !== audioId));
      void load();
    }
  };

  const runIntegrityCheck = async () => {
    setShowIntegrity(true);
    const res = await fetch('/api/admin/integrity');
    if (res.ok) setIntegrityReport(await res.json());
  };

  const runOrphanRepair = async () => {
    const res = await fetch('/api/admin/integrity', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dryRun: false,
        actions: ['detach_deleted_nitya_slugs', 'clean_broken_bookmarks', 'clean_broken_reading_history'],
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok && d.after) {
      setIntegrityReport(d.after);
      notify(`Orphan repair complete. Affected: ${JSON.stringify(d.affected)}`, 'ok');
    } else {
      notify(d.error || 'Repair denied.', 'error');
    }
  };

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
      notify(`Promoted verse #${item.verse_number} (${item.language_code}) → ${nextProvenance}`, 'ok');
      void load();
    } else {
      const data = await res.json().catch(() => ({}));
      notify(data.error || 'Could not update translation provenance', 'error');
    }
  };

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
    const data = await res.json().catch(() => ({}));
    if (res.status === 409) notify(`Conflict (409): ${data.error}`, 'error');
    else if (!res.ok) notify(data.error || 'Update denied', 'error');
    else notify(`Updated '${row.title}' → ${nextPub}`, 'ok');
    void load();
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
      notify('Verse deleted.', 'ok');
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
    if (res.status === 409) notify(`Conflict (409): ${d.error}`, 'error');
    else if (!res.ok) notify(d.error || 'Could not update scripture', 'error');
    else {
      notify(`Updated '${editingScripture.title}'.`, 'ok');
      setEditingScripture(null);
      void load();
    }
  };

  const deleteScripture = async (id: string) => {
    const res = await fetch(`/api/admin/scriptures/${id}`, { method: 'DELETE' });
    const d = await res.json().catch(() => ({}));
    setConfirmDeleteId(null);
    if (res.ok) {
      notify(
        `Scripture deleted. ${d.preservedNityaSnapshots ? `Detached ${d.preservedNityaSnapshots} Personal Nitya snapshot(s) safely.` : 'No orphan references left.'}`,
        'ok'
      );
      if (items.length === 1 && page > 1) setPage(page - 1);
      else void load();
    } else {
      notify(d.error || 'Delete denied', 'error');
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
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      notify(data.error || 'Failed to save verse', 'error');
      return;
    }
    notify(`Saved verse #${verseForm.verseNumber} to '${editorTitle}'`, 'ok');
    setEditorId(null);
    void load();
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
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.preview) setPreviewModal(data.preview);
    else notify(data.error || 'Preview denied', 'error');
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
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      notify(data.error || 'Bulk job rejected', 'error');
      return;
    }
    notify(`Bulk job ${data.job.status}: ${data.job.succeeded_count} succeeded, ${data.job.failed_count} failed, ${data.job.skipped_count} skipped.`, 'ok');
    setSelectedIds(new Set());
    setSelectAllFiltered(false);
    void load();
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
            Scriptures &amp; Prayers Management
          </h1>
          <p className="text-xs text-[#968674]">
            {total} total records • Atomic transactional creation, optimistic locking &amp; orphan checks enabled
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={runIntegrityCheck}
            className="px-3 py-2 border border-[#42372e] bg-[#181411] hover:border-[#d4a853]/60 text-xs text-[#e0d3c2] inline-flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#d4a853]" /> Integrity Check
          </button>
          <button
            type="button"
            onClick={load}
            className="px-3 py-2 border border-[#42372e] bg-[#181411] hover:border-[#d4a853]/60 text-xs text-[#e0d3c2] inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="px-3.5 py-2 bg-[#d4a853] hover:bg-[#e2b866] text-[#14110e] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> New Prayer / Scripture
          </button>
        </div>
      </div>

      {msg && (
        <div
          role={msg.tone === 'error' ? 'alert' : 'status'}
          className={`border-l-2 px-4 py-2.5 text-xs ${
            msg.tone === 'error'
              ? 'border-red-500 bg-red-500/10 text-red-200'
              : msg.tone === 'ok'
                ? 'border-emerald-500 bg-emerald-500/10 text-emerald-200'
                : 'border-[#d4a853] bg-[#d4a853]/10 text-[#f0e8dc]'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Complete Atomic Prayer / Scripture Upload Form */}
      {showCreate && (
        <form onSubmit={handleCreate} className="border border-[#3a3027] bg-[#181411] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2d2620] pb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#f2eae0]">Upload / Create Prayer or Scripture</h2>
              <p className="text-[11px] text-[#968674]">
                Saved inside a single PostgreSQL transaction (metadata, verses, transliteration, meanings &amp; optional audio).
              </p>
            </div>
            <label className="cursor-pointer px-3 py-1.5 border border-[#d4a853]/50 text-[#e0b96a] hover:bg-[#d4a853]/10 text-xs inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              {uploadingFile ? 'Parsing file…' : 'Upload .txt / .md / .json'}
              <input type="file" accept=".txt,.md,.json" onChange={handlePrayerFileUpload} className="hidden" />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1 block">
              <span className="text-[10px] uppercase tracking-[0.16em] text-[#a69684]">Title *</span>
              <input
                required
                placeholder="e.g. Durga Chalisa"
                value={form.title}
                onChange={(e) => {
                  const nextTitle = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    title: nextTitle,
                    slug: slugTouched ? prev.slug : autoSlug(nextTitle),
                  }));
                }}
                className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-[10px] uppercase tracking-[0.16em] text-[#a69684]">URL Slug (auto-generated)</span>
              <input
                placeholder="durga-chalisa"
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setForm({ ...form, slug: e.target.value });
                }}
                className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] font-mono text-xs text-[#f2eae0]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-[10px] uppercase tracking-[0.16em] text-[#a69684]">Category *</span>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]"
              >
                {ALL_CATEGORIES.map(([k, lbl]) => (
                  <option key={k} value={k}>{lbl}</option>
                ))}
              </select>
            </label>
            <input placeholder="Deity (e.g. Maa Durga)" value={form.deity} onChange={(e) => setForm({ ...form, deity: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
            <input placeholder="Original Language (Sanskrit, Hindi, Awadhi)" value={form.originalLanguage} onChange={(e) => setForm({ ...form, originalLanguage: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
            <input placeholder="Source Attribution (optional)" value={form.sourceName} onChange={(e) => setForm({ ...form, sourceName: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
            <input type="number" min={1} max={300} placeholder="Duration (min)" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
            <select
              aria-label="Publication status"
              value={form.publicationStatus}
              onChange={(e) => setForm({ ...form, publicationStatus: e.target.value as 'draft' | 'published' })}
              className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]"
            >
              <option value="draft">Save as Draft</option>
              <option value="published">Publish Immediately (Visible to Users)</option>
            </select>
            <input placeholder="Summary" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
          </div>

          <label className="block space-y-1">
            <span className="text-[10px] uppercase tracking-[0.16em] text-[#a69684]">
              Prayer Text / Verses (Devanagari / Sanskrit / Hindi — separate multiple verses by a blank line)
            </span>
            <textarea
              rows={5}
              placeholder="नमो नमो दुर्गे सुख करनी।&#10;&#10;नमो नमो अम्बे दुःख हरनी।"
              value={form.originalText}
              onChange={(e) => setForm({ ...form, originalText: e.target.value })}
              className="w-full p-3 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0] font-serif leading-relaxed"
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <textarea rows={2} placeholder="IAST Transliteration (verse 1, optional)" value={form.iast} onChange={(e) => setForm({ ...form, iast: e.target.value })} className="p-2.5 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
            <textarea rows={2} placeholder="English Meaning (verse 1, optional)" value={form.meaningEn} onChange={(e) => setForm({ ...form, meaningEn: e.target.value })} className="p-2.5 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
            <textarea rows={2} placeholder="Hindi Meaning (देवनागरी, optional)" value={form.meaningHi} onChange={(e) => setForm({ ...form, meaningHi: e.target.value })} className="p-2.5 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
            <textarea rows={2} placeholder="Hinglish / Sanskrit Meaning (optional)" value={form.meaningHinglish} onChange={(e) => setForm({ ...form, meaningHinglish: e.target.value })} className="p-2.5 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <input placeholder="Optional Audio Title" value={form.audioTitle} onChange={(e) => setForm({ ...form, audioTitle: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
            <input placeholder="Optional HTTPS Audio URL (.mp3/.m4a/.wav/.ogg)" value={form.audioUrl} onChange={(e) => setForm({ ...form, audioUrl: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 border border-[#42372e] text-xs text-[#cec0af]">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingCreate}
              className="px-5 py-2 bg-[#d4a853] hover:bg-[#e2b866] text-[#14110e] text-xs font-semibold disabled:opacity-50"
            >
              {submittingCreate ? 'Saving Prayer…' : form.publicationStatus === 'published' ? 'Save & Publish Prayer' : 'Create Draft Prayer'}
            </button>
          </div>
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
          {ALL_CATEGORIES.map(([k, lbl]) => (
            <option key={k} value={k}>{lbl}</option>
          ))}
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
          className={`px-3 py-2 border text-xs font-medium transition ${
            reviewFilter
              ? 'border-[#d4a853] bg-[#d4a853]/20 text-[#e0b96a]'
              : 'border-[#3a3027] bg-[#181411] text-[#cec0af] hover:border-[#d4a853]/50'
          }`}
        >
          {reviewFilter ? 'Showing AI Review Queue' : 'AI Review Queue'}
        </button>
      </div>

      {/* Bulk Selection Bar */}
      {selectionCount > 0 && (
        <div className="border border-[#d4a853]/40 bg-[#d4a853]/10 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-[#e0b96a]">
              {selectAllFiltered ? `All ${total} filtered records selected` : `${selectedIds.size} selected on page`}
            </span>
            {!selectAllFiltered && total > items.length && (
              <button type="button" onClick={() => setSelectAllFiltered(true)} className="underline text-[#e0b96a]">
                Select all {total} matching records
              </button>
            )}
            <button type="button" onClick={() => { setSelectedIds(new Set()); setSelectAllFiltered(false); }} className="text-[#cec0af] underline">
              Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => runBulk('bulk_publish')} className="px-2.5 py-1 bg-emerald-700 text-white">Bulk Publish</button>
            <button type="button" onClick={() => runBulk('bulk_unpublish')} className="px-2.5 py-1 bg-[#3a3027] text-white">Unpublish</button>
            <button type="button" onClick={() => runBulk('bulk_archive')} className="px-2.5 py-1 bg-[#3a3027] text-white">Archive</button>
            <button type="button" onClick={requestDeletePreview} className="px-2.5 py-1 bg-red-700 text-white inline-flex items-center gap-1"><Trash2 className="w-3 h-3" /> Delete</button>
          </div>
        </div>
      )}

      {/* Responsive Mobile Record Cards */}
      <div className="md:hidden divide-y divide-[#2d2620] border-y border-[#2d2620]">
        {items.map((row) => (
          <div key={row.id} className="py-4 space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <button type="button" onClick={() => toggleRow(row.id)} aria-label={`Select ${row.title}`} className="mt-0.5 shrink-0">
                  {selectedIds.has(row.id) || selectAllFiltered ? <CheckSquare className="w-4 h-4 text-[#d4a853]" /> : <Square className="w-4 h-4 text-[#877867]" />}
                </button>
                <div className="min-w-0">
                  <div className="font-semibold text-[#f2eae0] truncate">{row.title}</div>
                  <div className="text-[11px] font-mono text-[#877867] truncate">{row.slug} • v{row.version}</div>
                </div>
              </div>
              <span className={`px-2 py-0.5 text-[10px] uppercase shrink-0 ${
                row.publication_status === 'published' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-[#2a231d] text-[#cec0af]'
              }`}>
                {row.publication_status}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => openVerseEditor(row)} className="px-3 py-1.5 border border-[#3a3027] text-[#e0d3c2] inline-flex items-center gap-1">
                <Edit3 className="w-3 h-3" /> Verses ({row.verse_count})
              </button>
              <button type="button" onClick={() => openAudioModal(row)} className="px-3 py-1.5 border border-[#3a3027] text-[#e0d3c2] inline-flex items-center gap-1">
                <Music className="w-3 h-3" /> Audio ({row.audio_count ?? 0})
              </button>
              <button type="button" onClick={() => togglePublish(row)} className="px-3 py-1.5 border border-[#3a3027] text-[#e0d3c2]">
                {row.publication_status === 'published' ? 'Unpublish' : 'Publish'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block border border-[#2d2620] bg-[#181411] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#110f0d] text-[#a69684] border-b border-[#2d2620]">
            <tr>
              <th className="p-3 w-10">
                <button type="button" onClick={togglePage} aria-label="Select current page">
                  {selectedIds.size === items.length && items.length > 0 ? <CheckSquare className="w-4 h-4 text-[#d4a853]" /> : <Square className="w-4 h-4" />}
                </button>
              </th>
              <th className="p-3">Title &amp; Slug</th>
              <th className="p-3">Category</th>
              <th className="p-3">Language</th>
              <th className="p-3">Verses</th>
              <th className="p-3">Translations</th>
              <th className="p-3">Status</th>
              <th className="p-3">Ver</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2d2620]">
            {items.map((row) => (
              <tr key={row.id} className="hover:bg-[#201b17]">
                <td className="p-3">
                  <button type="button" onClick={() => toggleRow(row.id)} aria-label={`Select ${row.title}`}>
                    {selectedIds.has(row.id) || selectAllFiltered ? <CheckSquare className="w-4 h-4 text-[#d4a853]" /> : <Square className="w-4 h-4 text-[#877867]" />}
                  </button>
                </td>
                <td className="p-3">
                  <div className="font-medium text-[#f2eae0]">{row.title}</div>
                  <div className="text-[11px] font-mono text-[#877867]">{row.slug}</div>
                </td>
                <td className="p-3 text-[#cec0af] capitalize">{row.category.replace('_', ' ')}</td>
                <td className="p-3 text-[#cec0af]">{row.original_language}</td>
                <td className="p-3 text-[#cec0af]">{row.verse_count}</td>
                <td className="p-3">
                  <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                    {([['EN', row.trans_en ?? 0], ['HI', row.trans_hi ?? 0], ['HGL', row.trans_hinglish ?? 0], ['SA', row.trans_sa ?? 0]] as const).map(([lbl, cnt]) => {
                      const complete = row.verse_count > 0 && cnt >= row.verse_count;
                      const partial = cnt > 0 && !complete;
                      return (
                        <span
                          key={lbl}
                          className={`px-1.5 py-0.5 border ${
                            complete
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                              : partial
                                ? 'border-[#d4a853]/40 bg-[#d4a853]/15 text-[#e0b96a]'
                                : 'border-[#3a3027] bg-[#110f0d] text-[#877867]'
                          }`}
                        >
                          {lbl} {cnt}
                        </span>
                      );
                    })}
                  </div>
                </td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 text-[10px] uppercase ${
                    row.publication_status === 'published' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-[#2a231d] text-[#cec0af]'
                  }`}>
                    {row.publication_status}
                  </span>
                </td>
                <td className="p-3 font-mono text-[#877867]">v{row.version}</td>
                <td className="p-3 flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => openVerseEditor(row)} className="px-2 py-1 border border-[#3a3027] hover:border-[#d4a853]/50 text-[#e0d3c2] inline-flex items-center gap-1">
                    <Edit3 className="w-3 h-3" /> Verses
                  </button>
                  <button type="button" onClick={() => openAudioModal(row)} aria-label={`Audio for ${row.title}`} className="px-2 py-1 border border-[#3a3027] hover:border-[#d4a853]/50 text-[#e0d3c2] inline-flex items-center gap-1">
                    <Music className="w-3 h-3" /> {row.audio_count ?? 0}
                  </button>
                  {(row.ai_assisted_count ?? 0) > 0 && (
                    <button type="button" onClick={() => openReviewQueue(row)} className="px-2 py-1 border border-[#d4a853]/40 bg-[#d4a853]/15 text-[#e0b96a] text-[11px]">
                      Review ({row.ai_assisted_count})
                    </button>
                  )}
                  <button type="button" onClick={() => setEditingScripture(row)} className="px-2 py-1 border border-[#3a3027] hover:border-[#d4a853]/50 text-[#e0d3c2]">
                    Edit
                  </button>
                  <button type="button" onClick={() => togglePublish(row)} className="px-2.5 py-1 border border-[#3a3027] hover:border-[#d4a853]/50 text-[#e0d3c2]">
                    {row.publication_status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button type="button" onClick={() => setConfirmDeleteId(row.id)} aria-label={`Delete ${row.title}`} className="px-2 py-1 border border-red-500/40 text-red-400 hover:text-red-300">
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

      {/* Audio Assets Modal */}
      {audioTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70" onClick={() => setAudioTarget(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg border border-[#42372e] bg-[#181411] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#f2eae0]">Audio Assets — {audioTarget.title}</h2>
              <button type="button" onClick={() => setAudioTarget(null)} className="text-[#a69684]"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={addAudioAsset} className="space-y-2.5">
              <input required placeholder="Track Title" value={audioForm.title} onChange={(e) => setAudioForm({ ...audioForm, title: e.target.value })} className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              <input required placeholder="HTTPS Audio URL (.mp3/.m4a/.wav/.ogg)" value={audioForm.audioUrl} onChange={(e) => setAudioForm({ ...audioForm, audioUrl: e.target.value })} className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="Artist / Reciter" value={audioForm.artistOrReciter} onChange={(e) => setAudioForm({ ...audioForm, artistOrReciter: e.target.value })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
                <input type="number" min={0} placeholder="Duration (sec)" value={audioForm.durationSeconds} onChange={(e) => setAudioForm({ ...audioForm, durationSeconds: Number(e.target.value) })} className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              </div>
              <button type="submit" className="px-4 py-2 bg-[#d4a853] text-[#14110e] text-xs font-semibold">Link Audio Asset</button>
            </form>
            <div className="divide-y divide-[#2d2620] max-h-48 overflow-y-auto">
              {audioAssets.length === 0 ? (
                <p className="text-xs text-[#877867] py-2">No audio assets linked yet.</p>
              ) : (
                audioAssets.map((a) => (
                  <div key={a.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="text-[#f2eae0] truncate">{a.title}</div>
                      <div className="text-[10px] font-mono text-[#877867] truncate">{a.audio_url}</div>
                    </div>
                    <button type="button" onClick={() => deleteAudioAsset(a.id)} className="text-red-400 p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Orphan & Integrity Diagnostics Modal */}
      {showIntegrity && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70" onClick={() => setShowIntegrity(false)}>
          <div role="dialog" aria-modal="true" aria-label="Database Orphan and Integrity Diagnostics" onClick={(e) => e.stopPropagation()} className="w-full max-w-lg border border-[#42372e] bg-[#181411] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#f2eae0]">Database Orphan &amp; Integrity Diagnostics</h2>
              <button type="button" aria-label="Close integrity diagnostics" onClick={() => setShowIntegrity(false)} className="text-[#a69684] hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            {integrityReport ? (
              <div className="space-y-3 text-xs">
                <p className={integrityReport.totalIssues === 0 ? 'text-emerald-300' : 'text-[#e0b96a]'}>
                  Total issues detected: <strong>{integrityReport.totalIssues}</strong>
                </p>
                <div className="divide-y divide-[#2d2620] border border-[#2d2620] bg-[#110f0d]">
                  {Object.entries(integrityReport.counts).map(([k, v]) => (
                    <div key={k} className="px-3 py-2 flex items-center justify-between">
                      <span className="text-[#cec0af] font-mono text-[11px]">{k}</span>
                      <span className={v > 0 ? 'text-[#e0b96a] font-semibold' : 'text-emerald-400'}>{v}</span>
                    </div>
                  ))}
                </div>
                {integrityReport.totalIssues > 0 && (
                  <button type="button" onClick={runOrphanRepair} className="px-4 py-2 bg-[#d4a853] text-[#14110e] text-xs font-semibold">
                    Run Safe Repair (Audited)
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#968674]">Scanning database relationships…</p>
            )}
          </div>
        </div>
      )}

      {/* Verse Editorial Drawer */}
      {editorId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-[#42372e] bg-[#181411] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#f2eae0]">Manage Verses — {editorTitle}</h2>
              <button type="button" onClick={() => setEditorId(null)} className="text-[#a69684] hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            {existingVerses.length > 0 && (
              <div className="max-h-40 overflow-y-auto divide-y divide-[#2d2620] border border-[#2d2620]">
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
                      className="text-left truncate flex-1 hover:text-[#d4a853]"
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
                <input type="number" min={1} required value={verseForm.verseNumber} onChange={(e) => setVerseForm({ ...verseForm, verseNumber: Number(e.target.value) })} placeholder="Verse #" className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
                <input value={verseForm.sectionTitle} onChange={(e) => setVerseForm({ ...verseForm, sectionTitle: e.target.value })} placeholder="Section (e.g. Chaupai 1)" className="px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              </div>
              <textarea required rows={3} value={verseForm.originalText} onChange={(e) => setVerseForm({ ...verseForm, originalText: e.target.value })} placeholder="Original Devanagari text" className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              <textarea rows={2} value={verseForm.iast} onChange={(e) => setVerseForm({ ...verseForm, iast: e.target.value })} placeholder="IAST Transliteration" className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              <textarea rows={2} value={verseForm.meaningEn} onChange={(e) => setVerseForm({ ...verseForm, meaningEn: e.target.value })} placeholder="English Meaning" className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              <textarea rows={2} value={verseForm.meaningHi} onChange={(e) => setVerseForm({ ...verseForm, meaningHi: e.target.value })} placeholder="Hindi Meaning (देवनागरी)" className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              <textarea rows={2} value={verseForm.meaningHinglish} onChange={(e) => setVerseForm({ ...verseForm, meaningHinglish: e.target.value })} placeholder="Hinglish Meaning (Roman script)" className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              <textarea rows={2} value={verseForm.meaningSa} onChange={(e) => setVerseForm({ ...verseForm, meaningSa: e.target.value })} placeholder="Sanskrit Explanation (संस्कृतम्)" className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]" />
              <select value={verseForm.provenance} onChange={(e) => setVerseForm({ ...verseForm, provenance: e.target.value })} aria-label="Translation provenance" className="w-full px-3 py-2 bg-[#110f0d] border border-[#3a3027] text-xs text-[#f2eae0]">
                <option value="traditional_verified">Traditional Verified</option>
                <option value="editorial_reviewed">Editorial Reviewed</option>
                <option value="ai_assisted">AI-Assisted (requires review)</option>
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditorId(null)} className="px-3 py-2 border border-[#42372e] text-xs text-[#cec0af]">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-[#d4a853] text-[#14110e] text-xs font-semibold">Save Verse</button>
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
        description="Verses, translations, and linked audio will cascade-delete safely. Any Personal Nitya user snapshots will be preserved with their broken link detached."
        confirmLabel="Delete"
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => confirmDeleteId && void deleteScripture(confirmDeleteId)}
      />

      {/* Bulk Delete Dry-Run Preview Modal */}
      {previewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
          <div className="w-full max-w-md border border-red-500/40 bg-[#181411] p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#f2eae0]">Confirm Bulk Delete</h2>
            <p className="text-xs text-[#cec0af]">
              Affected scriptures: <strong className="text-red-300">{previewModal.affectedCount}</strong>
            </p>
            {previewModal.warnings.map((w, i) => (
              <p key={i} className="text-xs text-[#e0b96a] bg-[#d4a853]/10 border border-[#d4a853]/30 p-2">{w}</p>
            ))}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPreviewModal(null)} className="px-3 py-2 border border-[#42372e] text-xs text-[#cec0af]">Cancel</button>
              <button type="button" onClick={() => runBulk('bulk_delete')} className="px-4 py-2 bg-red-700 text-white text-xs font-semibold">
                {previewModal.requiresDualApproval ? 'Submit for Dual Approval' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI-Assisted Translation Review Queue Modal */}
      {reviewScripture && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="w-full max-w-3xl max-h-[85vh] border border-[#d4a853]/30 bg-[#181411] p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-sm font-semibold text-[#f2eae0]">
                  AI-Assisted Translation Review — {reviewScripture.title}
                </h2>
                <p className="text-[11px] text-[#968674]">
                  {reviewItems.length} draft(s) awaiting human review. Only approved entries are promoted.
                </p>
              </div>
              <button type="button" onClick={() => setReviewScripture(null)} className="text-[#a69684] hover:text-white">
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
                  <div key={it.translation_id} className="border border-[#2d2620] bg-[#110f0d] p-4 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#e0b96a]">
                        Verse #{it.verse_number} {it.section_title ? `• ${it.section_title}` : ''} — {it.language_code.toUpperCase()}
                      </span>
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => updateTranslationProvenance(it, 'editorial_reviewed')} className="px-2.5 py-1 bg-sky-600/25 border border-sky-500/40 text-sky-200">
                          Approve (Editorial)
                        </button>
                        <button type="button" onClick={() => updateTranslationProvenance(it, 'traditional_verified')} className="px-2.5 py-1 bg-emerald-600/25 border border-emerald-500/40 text-emerald-200">
                          Verify (Scholar)
                        </button>
                      </div>
                    </div>
                    <p className="text-[#a69684] whitespace-pre-line">{it.original_text}</p>
                    <p className="text-[#f2eae0] leading-relaxed border-t border-[#2d2620] pt-2">{it.full_meaning}</p>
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
