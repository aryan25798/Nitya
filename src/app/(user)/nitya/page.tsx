'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  CopyPlus,
  Edit3,
  ExternalLink,
  Flame,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { idbDelete, idbGetAll, idbPut } from '@/lib/offline/idb';
import { syncGuestDataToCloud } from '@/lib/offline/sync';
import { useCompanionPageContext } from '@/components/user/CompanionContext';
import { useLanguage } from '@/components/i18n/LanguageContext';
import SearchInput from '@/components/ui/SearchInput';
import PaginationBar from '@/components/ui/PaginationBar';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

interface RoutineStep {
  title: string;
  stepType: string;
  scriptureSlug?: string;
  durationMinutes?: number;
  position: number;
}

interface LocalRoutine {
  id: string;
  name: string;
  scheduleType: string;
  scheduledTime?: string;
  steps: RoutineStep[];
  completedDates?: string[];
  source?: 'local' | 'cloud';
}

interface LocalBookmark {
  id: string;
  scriptureSlug: string;
  title?: string;
  verseNumber?: number;
}

interface NityaEntryItem {
  id: string;
  title: string;
  collection_name: string;
  content_type: string;
  scripture_slug: string | null;
  original_text: string | null;
  transliteration: string | null;
  meaning: string | null;
  language_code: string;
  source_name: string | null;
  source_url: string | null;
  attribution: string | null;
  verification_status: string;
  content_origin: string;
  chapter_or_section: string | null;
  chapters_json: Array<{ number: number; title: string; originalText: string; meaning?: string; sourceUrl?: string }>;
  is_user_created: boolean;
  display_order: number;
}

function getProvenanceBadge(status: string): { label: string; className: string } {
  switch (status) {
    case 'verified_scripture':
    case 'verified_traditional_prayer':
      return { label: 'Verified Scripture', className: 'border-emerald-700/40 text-emerald-800 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30' };
    case 'external_attributed':
      return { label: 'External Source (Attributed)', className: 'border-accent-gold/50 text-accent-gold bg-bg-surface' };
    case 'ai_composed':
      return { label: 'AI-Composed Devotional', className: 'border-accent-saffron/50 text-accent-saffron bg-bg-surface' };
    default:
      return { label: 'Personal Entry', className: 'border-border-strong text-text-secondary bg-bg-surface' };
  }
}

interface SankalpaItem {
  id: string;
  title: string;
  targetDays: 11 | 21 | 40;
  completedDates: string[];
  startedDate: string;
}

interface LibraryOption {
  slug: string;
  title: string;
}

const DEFAULT_COLLECTIONS = [
  { id: 'pratah', name: 'Pratah (Morning)', desc: 'Gayatri Mantra, Ganesh Stotram, Hanuman Chalisa', slugs: ['gayatri-mantra', 'ganesh-stotram', 'hanuman-chalisa'] },
  { id: 'sandhya', name: 'Sandhya (Evening)', desc: 'Om Jai Jagdish Hare, Lingashtakam, Lakshmi Aarti', slugs: ['om-jai-jagdish-hare', 'lingashtakam', 'lakshmi-aarti'] },
  { id: 'night', name: 'Night Contemplation', desc: 'Bhagavad Gita Ch. 12, Ram Raksha Stotram', slugs: ['bhagavad-gita-chapter-12', 'ram-raksha-stotram'] },
  { id: 'monday', name: 'Monday (Somvar)', desc: 'Mahamrityunjaya Mantra & Lingashtakam', slugs: ['mahamrityunjaya-mantra', 'lingashtakam'] },
  { id: 'tuesday', name: 'Tuesday (Mangalvar)', desc: 'Hanuman Chalisa', slugs: ['hanuman-chalisa'] },
  { id: 'friday', name: 'Friday (Shukravar)', desc: 'Shri Suktam & Lakshmi Aarti', slugs: ['shri-suktam', 'lakshmi-aarti'] },
];

const SANKALPA_KEY = 'nd_sankalpas';

export default function MyNityaPage() {
  const { dict } = useLanguage();
  useCompanionPageContext({ page: 'nitya' });
  const [tab, setTab] = useState<'sadhana' | 'collections'>('sadhana');
  const [routines, setRoutines] = useState<LocalRoutine[]>([]);
  const [bookmarks, setBookmarks] = useState<LocalBookmark[]>([]);
  const [nityaEntries, setNityaEntries] = useState<NityaEntryItem[]>([]);
  const [nityaTotal, setNityaTotal] = useState(0);
  const [nityaTotalPages, setNityaTotalPages] = useState(1);
  const [nityaPage, setNityaPage] = useState(1);
  const [nityaPageSize, setNityaPageSize] = useState(10);
  const [nityaSearch, setNityaSearch] = useState('');
  const [nityaOriginFilter, setNityaOriginFilter] = useState('all');
  const [nityaLangFilter, setNityaLangFilter] = useState('all');
  const [editingEntry, setEditingEntry] = useState<NityaEntryItem | null>(null);
  const [editEntryForm, setEditEntryForm] = useState({ title: '', collectionName: 'general', originalText: '', meaning: '' });
  const [editingRoutineId, setEditingRoutineId] = useState<string | null>(null);
  const [editRoutineName, setEditRoutineName] = useState('');
  const [editRoutineTime, setEditRoutineTime] = useState('07:00');
  const [editingSankalpaId, setEditingSankalpaId] = useState<string | null>(null);
  const [editSankalpaTitle, setEditSankalpaTitle] = useState('');
  const [confirmTarget, setConfirmTarget] = useState<{ kind: 'entry' | 'routine' | 'sankalpa'; id: string; label: string; extra?: LocalRoutine } | null>(null);
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);
  const [library, setLibrary] = useState<LibraryOption[]>([]);
  const [sankalpas, setSankalpas] = useState<SankalpaItem[]>([]);
  const [newName, setNewName] = useState('');
  const [newTime, setNewTime] = useState('07:00');
  const [selectedSlug, setSelectedSlug] = useState('hanuman-chalisa');
  const [sankalpaTitle, setSankalpaTitle] = useState('Daily Hanuman Chalisa');
  const [sankalpaDays, setSankalpaDays] = useState<11 | 21 | 40>(21);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);

  const loadAll = async () => {
    const [localR, localB] = await Promise.all([
      idbGetAll<LocalRoutine>('routines'),
      idbGetAll<LocalBookmark>('bookmarks'),
    ]);

    const mergedR = new Map<string, LocalRoutine>();
    for (const r of localR) mergedR.set(r.id, { ...r, source: 'local' });

    try {
      const cloudR = await fetch('/api/nitya/routines').then((r) => (r.ok ? r.json() : null));
      if (cloudR && Array.isArray(cloudR.items)) {
        for (const cr of cloudR.items as Array<{
          id: string;
          name: string;
          schedule_type: string;
          scheduled_time: string | null;
          steps: Array<{ title: string; step_type: string; scripture_slug: string | null; duration_minutes: number; position: number }>;
        }>) {
          const dupByName = Array.from(mergedR.values()).find((x) => x.name.toLowerCase() === cr.name.toLowerCase());
          if (!dupByName) {
            mergedR.set(cr.id, {
              id: cr.id,
              name: cr.name,
              scheduleType: cr.schedule_type,
              scheduledTime: cr.scheduled_time ?? undefined,
              steps: (cr.steps ?? []).map((st) => ({
                title: st.title,
                stepType: st.step_type,
                scriptureSlug: st.scripture_slug ?? undefined,
                durationMinutes: st.duration_minutes,
                position: st.position,
              })),
              completedDates: [],
              source: 'cloud',
            });
          }
        }
      }
    } catch {
      // offline mode
    }

    const mergedB = new Map<string, LocalBookmark>();
    for (const b of localB) mergedB.set(`${b.scriptureSlug}:${b.verseNumber ?? 0}`, b);
    try {
      const cloudB = await fetch('/api/nitya/bookmarks').then((r) => (r.ok ? r.json() : null));
      if (cloudB && !cloudB.guest && Array.isArray(cloudB.items)) {
        for (const cb of cloudB.items as Array<{ id: string; scripture_slug: string; title?: string; verse_number?: number }>) {
          const k = `${cb.scripture_slug}:${cb.verse_number ?? 0}`;
          if (!mergedB.has(k)) {
            mergedB.set(k, { id: cb.id, scriptureSlug: cb.scripture_slug, title: cb.title, verseNumber: cb.verse_number });
          }
        }
      }
    } catch {
      // offline
    }

    setRoutines(Array.from(mergedR.values()));
    setBookmarks(Array.from(mergedB.values()));

    try {
      const entRes = await fetch('/api/nitya/entries').then((r) => (r.ok ? r.json() : null));
      if (entRes && Array.isArray(entRes.items)) {
        setNityaEntries(entRes.items);
      }
    } catch {
      // offline
    }
  };

  const loadEntries = async (pg = nityaPage, sz = nityaPageSize, q = nityaSearch, origin = nityaOriginFilter, lang = nityaLangFilter) => {
    try {
      const params = new URLSearchParams({
        page: String(pg),
        pageSize: String(sz),
      });
      if (q.trim()) params.set('q', q.trim());
      if (origin !== 'all') params.set('origin', origin);
      if (lang !== 'all') params.set('language', lang);
      const entRes = await fetch(`/api/nitya/entries?${params.toString()}`).then((r) => (r.ok ? r.json() : null));
      if (entRes && Array.isArray(entRes.items)) {
        setNityaEntries(entRes.items);
        setNityaTotal(entRes.total ?? entRes.items.length);
        setNityaTotalPages(entRes.totalPages ?? 1);
      }
    } catch {
      // offline
    }
  };

  const loadSankalpas = async () => {
    try {
      const res = await fetch('/api/nitya/sankalpas?pageSize=50');
      if (res.ok) {
        const d = await res.json();
        const serverItems: SankalpaItem[] = (d.items ?? []).map(
          (row: { id: string; title: string; target_days: 11 | 21 | 40; completed_dates: string[]; started_date: string }) => ({
            id: row.id,
            title: row.title,
            targetDays: row.target_days,
            completedDates: Array.isArray(row.completed_dates) ? row.completed_dates : [],
            startedDate: row.started_date,
          })
        );
        setSankalpas(serverItems);
        // One-time migration if legacy localStorage sankalpas exist and server is empty
        if (serverItems.length === 0) {
          const raw = localStorage.getItem(SANKALPA_KEY);
          if (raw) {
            const legacy: SankalpaItem[] = JSON.parse(raw);
            if (Array.isArray(legacy) && legacy.length > 0) {
              for (const item of legacy.slice(0, 10)) {
                await fetch('/api/nitya/sankalpas', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    title: item.title,
                    targetDays: [11, 21, 40, 108].includes(item.targetDays) ? item.targetDays : 21,
                    startedDate: item.startedDate,
                    completedDates: item.completedDates ?? [],
                  }),
                }).catch(() => undefined);
              }
              localStorage.removeItem(SANKALPA_KEY);
              const refreshed = await fetch('/api/nitya/sankalpas?pageSize=50').then((r) => (r.ok ? r.json() : null));
              if (refreshed && Array.isArray(refreshed.items)) {
                setSankalpas(
                  refreshed.items.map(
                    (row: { id: string; title: string; target_days: 11 | 21 | 40; completed_dates: string[]; started_date: string }) => ({
                      id: row.id,
                      title: row.title,
                      targetDays: row.target_days,
                      completedDates: Array.isArray(row.completed_dates) ? row.completed_dates : [],
                      startedDate: row.started_date,
                    })
                  )
                );
              }
            }
          }
        }
      }
    } catch {
      // offline fallback
      try {
        const raw = localStorage.getItem(SANKALPA_KEY);
        if (raw) setSankalpas(JSON.parse(raw));
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    void loadEntries(nityaPage, nityaPageSize, nityaSearch, nityaOriginFilter, nityaLangFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nityaPage, nityaPageSize, nityaSearch, nityaOriginFilter, nityaLangFilter]);

  useEffect(() => {
    loadAll();
    void loadSankalpas();
    fetch('/api/scriptures?pageSize=50')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setLibrary((d.items ?? []).map((i: { slug: string; title: string }) => ({ slug: i.slug, title: i.title }))))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveSankalpas = (next: SankalpaItem[]) => {
    setSankalpas(next);
    try {
      localStorage.setItem(SANKALPA_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleCreateRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const scTitle = library.find((l) => l.slug === selectedSlug)?.title || selectedSlug.replace(/-/g, ' ');
    const routine: LocalRoutine = {
      id: `rt_${Date.now()}`,
      name: newName.trim(),
      scheduleType: 'daily',
      scheduledTime: newTime,
      steps: [{ title: scTitle, stepType: 'scripture', scriptureSlug: selectedSlug, durationMinutes: 8, position: 0 }],
      completedDates: [],
      source: 'local',
    };
    await idbPut('routines', routine);
    fetch('/api/nitya/routines', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(routine),
    }).catch(() => undefined);
    setNewName('');
    loadAll();
  };

  const clonePreset = async (col: (typeof DEFAULT_COLLECTIONS)[number]) => {
    const routine: LocalRoutine = {
      id: `rt_preset_${col.id}_${Date.now()}`,
      name: col.name,
      scheduleType: 'daily',
      scheduledTime: col.id === 'sandhya' ? '18:30' : col.id === 'night' ? '21:30' : '07:00',
      steps: col.slugs.map((slug, idx) => ({
        title: library.find((l) => l.slug === slug)?.title || slug.replace(/-/g, ' '),
        stepType: 'scripture',
        scriptureSlug: slug,
        durationMinutes: 5,
        position: idx,
      })),
      completedDates: [],
      source: 'local',
    };
    await idbPut('routines', routine);
    setSyncMsg(`Added "${col.name}" to Today's Sadhana.`);
    setTab('sadhana');
    loadAll();
    setTimeout(() => setSyncMsg(null), 3000);
  };

  const moveStep = async (routine: LocalRoutine, idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= routine.steps.length) return;
    const steps = [...routine.steps];
    const tmp = steps[idx]!;
    steps[idx] = steps[target]!;
    steps[target] = tmp;
    const updated = { ...routine, steps: steps.map((s, i) => ({ ...s, position: i })) };
    await idbPut('routines', updated);
    loadAll();
  };

  const toggleComplete = async (r: LocalRoutine) => {
    const done = r.completedDates ?? [];
    const next = done.includes(today) ? done.filter((d) => d !== today) : [...done, today];
    await idbPut('routines', { ...r, completedDates: next });
    loadAll();
  };

  const handleDelete = async (r: LocalRoutine) => {
    await idbDelete('routines', r.id);
    if (r.source === 'cloud') {
      fetch(`/api/nitya/routines?id=${encodeURIComponent(r.id)}`, { method: 'DELETE' }).catch(() => undefined);
    }
    loadAll();
  };

  const addSankalpa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sankalpaTitle.trim()) return;
    const res = await fetch('/api/nitya/sankalpas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: sankalpaTitle.trim(), targetDays: sankalpaDays, startedDate: today }),
    });
    if (res.ok) {
      setSankalpaTitle('');
      void loadSankalpas();
    } else {
      const item: SankalpaItem = {
        id: `sk_${Date.now()}`,
        title: sankalpaTitle.trim(),
        targetDays: sankalpaDays,
        completedDates: [],
        startedDate: today,
      };
      saveSankalpas([item, ...sankalpas]);
      setSankalpaTitle('');
    }
  };

  const checkInSankalpa = async (id: string) => {
    const res = await fetch(`/api/nitya/sankalpas/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toggleDate: today }),
    });
    if (res.ok) {
      void loadSankalpas();
    } else {
      saveSankalpas(
        sankalpas.map((s) => {
          if (s.id !== id) return s;
          const exists = s.completedDates.includes(today);
          const dates = exists ? s.completedDates.filter((d) => d !== today) : [...s.completedDates, today];
          return { ...s, completedDates: dates };
        })
      );
    }
  };

  const saveEditSankalpa = async (id: string) => {
    if (!editSankalpaTitle.trim()) return;
    const res = await fetch(`/api/nitya/sankalpas/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: editSankalpaTitle.trim() }),
    });
    if (res.ok) {
      setEditingSankalpaId(null);
      void loadSankalpas();
    }
  };

  const deleteSankalpa = async (id: string) => {
    const res = await fetch(`/api/nitya/sankalpas/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      void loadSankalpas();
    } else {
      saveSankalpas(sankalpas.filter((s) => s.id !== id));
    }
  };

  const saveEditRoutine = async (r: LocalRoutine) => {
    if (!editRoutineName.trim()) return;
    const updated: LocalRoutine = { ...r, name: editRoutineName.trim(), scheduledTime: editRoutineTime };
    await idbPut('routines', updated);
    if (r.source === 'cloud') {
      await fetch('/api/nitya/routines', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: r.id, name: editRoutineName.trim(), scheduledTime: editRoutineTime }),
      }).catch(() => undefined);
    }
    setEditingRoutineId(null);
    loadAll();
  };

  const openEditEntry = (entry: NityaEntryItem) => {
    setEditingEntry(entry);
    setEditEntryForm({
      title: entry.title,
      collectionName: entry.collection_name,
      originalText: entry.original_text ?? '',
      meaning: entry.meaning ?? '',
    });
  };

  const saveEditEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    const payload: Record<string, string> = {
      collectionName: editEntryForm.collectionName,
      meaning: editEntryForm.meaning,
    };
    if (editingEntry.content_origin !== 'archive') {
      payload.title = editEntryForm.title;
      payload.originalText = editEntryForm.originalText;
    }
    const res = await fetch(`/api/nitya/entries/${encodeURIComponent(editingEntry.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setEditingEntry(null);
      setSyncMsg(dict.crud.saved);
      void loadEntries();
    } else {
      const d = await res.json().catch(() => ({}));
      setSyncMsg(d.error || 'Could not update entry.');
    }
    setTimeout(() => setSyncMsg(null), 3500);
  };

  const handleSync = async () => {
    const res = await syncGuestDataToCloud();
    if (res.ok) {
      setSyncMsg(
        `Synced safely (routines: ${res.merged?.routines ?? 0}, bookmarks: ${res.merged?.bookmarks ?? 0}, mala sessions: ${res.merged?.japamalaSessions ?? 0})`
      );
      loadAll();
    } else {
      setSyncMsg(res.error || 'Could not sync local data right now.');
    }
    setTimeout(() => setSyncMsg(null), 4000);
  };

  const handleMoveEntry = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= nityaEntries.length) return;
    const next = [...nityaEntries];
    const tmp = next[idx]!;
    next[idx] = next[target]!;
    next[target] = tmp;
    setNityaEntries(next);
    await fetch('/api/nitya/entries', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: next.map((e) => e.id) }),
    }).catch(() => undefined);
  };

  const handleDeleteEntry = async (id: string) => {
    const res = await fetch(`/api/nitya/entries/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      if (expandedEntryId === id) setExpandedEntryId(null);
      const nextPage = nityaEntries.length === 1 && nityaPage > 1 ? nityaPage - 1 : nityaPage;
      setNityaPage(nextPage);
      void loadEntries(nextPage);
      setSyncMsg(dict.crud.deleted);
      setTimeout(() => setSyncMsg(null), 3000);
    }
  };

  return (
    <div className="space-y-9 pb-16">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-subtle pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="editorial-eyebrow">{dict.nitya.eyebrow}</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-text-primary">
            {dict.nitya.title}
          </h1>
          <p className="text-sm sm:text-base text-text-secondary font-serif">{dict.nitya.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={handleSync}
          className="inline-flex items-center gap-2 text-xs font-medium text-text-secondary hover:text-accent-primary border-b border-border-strong hover:border-accent-primary pb-1 transition-colors"
        >
          <CloudUpload className="w-3.5 h-3.5" />
          Sync Local to Cloud
        </button>
      </div>

      {/* Underline Tab Rail */}
      <div className="flex items-center gap-7 border-b border-border-subtle">
        {([
          { id: 'sadhana', label: `Today's Sadhana`, count: routines.length },
          { id: 'collections', label: 'Saved & Collections', count: nityaTotal + bookmarks.length },
        ] as const).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative pb-3 text-xs tracking-[0.04em] transition-colors ${
                active ? 'text-text-primary font-semibold' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              {t.label}{' '}
              <span className="font-mono text-[10px] text-accent-gold ml-1">({t.count})</span>
              {active && (
                <span aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[2px] bg-accent-primary" />
              )}
            </button>
          );
        })}
      </div>

      {syncMsg && (
        <div role="status" className="border-l-2 border-accent-gold pl-3 py-1 text-xs text-text-primary">
          {syncMsg}
        </div>
      )}

      {tab === 'sadhana' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left: Daily Routines Ledger (Zero Boxed Cards) */}
          <div className="lg:col-span-7 space-y-8">
            <form
              onSubmit={handleCreateRoutine}
              className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end pb-6 border-b border-border-subtle"
            >
              <div className="sm:col-span-5">
                <label htmlFor="routine-name" className="editorial-eyebrow block mb-1.5">
                  New Routine
                </label>
                <input
                  id="routine-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Morning Hanuman Sadhana"
                  className="w-full py-2 bg-transparent border-b border-border-strong focus:border-accent-primary text-sm focus:outline-none"
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="routine-prayer" className="editorial-eyebrow block mb-1.5">
                  First Prayer
                </label>
                <select
                  id="routine-prayer"
                  value={selectedSlug}
                  onChange={(e) => setSelectedSlug(e.target.value)}
                  className="w-full py-2 bg-transparent border-b border-border-strong focus:border-accent-primary text-sm focus:outline-none"
                >
                  {library.length > 0 ? (
                    library.map((l) => (
                      <option key={l.slug} value={l.slug}>
                        {l.title}
                      </option>
                    ))
                  ) : (
                    <option value="hanuman-chalisa">Hanuman Chalisa</option>
                  )}
                </select>
              </div>
              <div className="sm:col-span-3 flex items-end gap-2">
                <input
                  type="time"
                  aria-label="Routine time"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="w-24 py-2 bg-transparent border-b border-border-strong text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-full bg-accent-primary text-parchment text-xs font-medium shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </form>

            <section className="space-y-2">
              <h2 className="editorial-eyebrow pb-2">My Daily Routines</h2>
              {routines.length === 0 ? (
                <p className="text-sm text-text-muted font-serif py-8 border-y border-border-subtle">
                  No custom routines yet. Create one above, clone a preset under{' '}
                  <strong className="text-text-primary">Saved &amp; Collections</strong>, or ask your AI Spiritual Companion.
                </p>
              ) : (
                <div className="divide-y divide-border-subtle border-y border-border-subtle">
                  {routines.map((r, rIdx) => {
                    const completed = (r.completedDates ?? []).includes(today);
                    return (
                      <div key={r.id} className="py-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-baseline gap-3">
                            <span className="font-mono text-[11px] text-accent-gold">
                              {String(rIdx + 1).padStart(2, '0')}
                            </span>
                            <div>
                              {editingRoutineId === r.id ? (
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="text"
                                    value={editRoutineName}
                                    onChange={(e) => setEditRoutineName(e.target.value)}
                                    className="py-1 px-2 bg-transparent border-b border-accent-primary text-sm focus:outline-none"
                                  />
                                  <input
                                    type="time"
                                    value={editRoutineTime}
                                    onChange={(e) => setEditRoutineTime(e.target.value)}
                                    className="py-1 bg-transparent border-b border-border-strong text-xs focus:outline-none"
                                  />
                                  <button type="button" onClick={() => saveEditRoutine(r)} className="px-3 py-1 rounded-full bg-accent-primary text-parchment text-xs">
                                    {dict.common.save}
                                  </button>
                                  <button type="button" onClick={() => setEditingRoutineId(null)} className="text-xs text-text-muted">
                                    {dict.common.cancel}
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <h3 className="font-display text-2xl font-semibold text-text-primary leading-tight">
                                    {r.name}
                                  </h3>
                                  <p className="text-xs text-text-muted mt-0.5">
                                    {r.scheduleType} • {r.scheduledTime || 'Anytime'}
                                    {r.source === 'cloud' ? ' • Synced' : ''}
                                  </p>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleComplete(r)}
                              aria-label="Mark routine complete"
                              className={`px-3 py-1 rounded-full text-xs border inline-flex items-center gap-1 transition-colors ${
                                completed
                                  ? 'bg-emerald-700 text-white border-emerald-700'
                                  : 'border-border-strong text-text-secondary hover:border-accent-gold'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {completed ? 'Done Today' : 'Mark Done'}
                            </button>
                            <button
                              type="button"
                              aria-label="Edit routine"
                              onClick={() => {
                                setEditingRoutineId(r.id);
                                setEditRoutineName(r.name);
                                setEditRoutineTime(r.scheduledTime || '07:00');
                              }}
                              className="p-1.5 text-text-muted hover:text-text-primary transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmTarget({ kind: 'routine', id: r.id, label: r.name, extra: r })}
                              aria-label="Delete routine"
                              className="p-1.5 text-text-muted hover:text-accent-primary transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="pl-7 space-y-1.5">
                          {r.steps.map((s, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between gap-2 text-xs py-1 border-b border-border-subtle/50 last:border-b-0"
                            >
                              <Link
                                href={s.scriptureSlug ? `/reader/${s.scriptureSlug}` : '/library'}
                                className="hover:text-accent-primary capitalize truncate text-text-secondary"
                              >
                                {i + 1}. {s.title}
                              </Link>
                              {r.steps.length > 1 && (
                                <span className="flex gap-1 shrink-0">
                                  <button
                                    type="button"
                                    aria-label="Move step up"
                                    onClick={() => moveStep(r, i, -1)}
                                    className="p-0.5 text-text-muted hover:text-text-primary"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Move step down"
                                    onClick={() => moveStep(r, i, 1)}
                                    className="p-0.5 text-text-muted hover:text-text-primary"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Right: Flush Tonal Parchment Sankalpa Ledger */}
          <aside className="lg:col-span-5 bg-bg-surface/60 border-l-2 border-accent-gold p-6 sm:p-7 space-y-6">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold flex items-center gap-2 text-text-primary">
                <Flame className="w-5 h-5 text-accent-saffron shrink-0" />
                Sankalpa &amp; Vows
              </h2>
              <p className="text-xs text-text-secondary font-serif leading-relaxed">
                Gentle 11, 21, or 40-day spiritual vows. Missing a day never breaks your Sankalpa — resume peacefully whenever you return.
              </p>
            </div>

            <form onSubmit={addSankalpa} className="space-y-3">
              <input
                type="text"
                aria-label="Sankalpa vow title"
                value={sankalpaTitle}
                onChange={(e) => setSankalpaTitle(e.target.value)}
                placeholder="Recite Gayatri 11 times daily"
                className="w-full py-2 bg-transparent border-b border-border-strong focus:border-accent-primary text-sm focus:outline-none"
              />
              <div className="flex items-center justify-between gap-3">
                <select
                  aria-label="Sankalpa duration"
                  value={sankalpaDays}
                  onChange={(e) => setSankalpaDays(Number(e.target.value) as 11 | 21 | 40)}
                  className="py-2 bg-transparent border-b border-border-strong text-xs focus:outline-none"
                >
                  <option value={11}>11 Days</option>
                  <option value={21}>21 Days</option>
                  <option value={40}>40 Days</option>
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full bg-accent-primary text-parchment text-xs font-medium"
                >
                  Begin Vow
                </button>
              </div>
            </form>

            {sankalpas.length > 0 && (
              <div className="divide-y divide-border-subtle border-t border-border-subtle">
                {sankalpas.map((sk) => {
                  const doneToday = sk.completedDates.includes(today);
                  const pct = Math.min(100, Math.round((sk.completedDates.length / sk.targetDays) * 100));
                  return (
                    <div key={sk.id} className="py-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          {editingSankalpaId === sk.id ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={editSankalpaTitle}
                                onChange={(e) => setEditSankalpaTitle(e.target.value)}
                                className="py-1 bg-transparent border-b border-accent-primary text-sm focus:outline-none"
                              />
                              <button type="button" onClick={() => saveEditSankalpa(sk.id)} className="text-xs font-medium text-accent-primary">
                                {dict.common.save}
                              </button>
                              <button type="button" onClick={() => setEditingSankalpaId(null)} className="text-xs text-text-muted">
                                {dict.common.cancel}
                              </button>
                            </div>
                          ) : (
                            <h3 className="font-display text-xl font-semibold text-text-primary leading-tight">
                              {sk.title}
                            </h3>
                          )}
                          <p className="text-[11px] font-mono text-text-muted mt-0.5">
                            Day {sk.completedDates.length} / {sk.targetDays} ({pct}%)
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label="Edit Sankalpa"
                            onClick={() => {
                              setEditingSankalpaId(sk.id);
                              setEditSankalpaTitle(sk.title);
                            }}
                            className="text-text-muted hover:text-text-primary"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmTarget({ kind: 'sankalpa', id: sk.id, label: sk.title })}
                            aria-label="Remove Sankalpa"
                            className="text-text-muted hover:text-accent-primary"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="h-[3px] bg-border-subtle overflow-hidden">
                        <div className="h-full bg-accent-saffron transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <button
                        type="button"
                        onClick={() => checkInSankalpa(sk.id)}
                        className={`text-xs font-medium border-b pb-0.5 transition-colors ${
                          doneToday
                            ? 'text-emerald-700 border-emerald-700'
                            : 'text-accent-primary border-border-strong hover:border-accent-primary'
                        }`}
                      >
                        {doneToday ? 'Offered Today' : 'Check In for Today →'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className="space-y-10">
          {/* Structured Personal Nitya Library */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="editorial-eyebrow">My Personal Nitya Library</h2>
              <span className="text-[11px] font-mono text-text-muted">{nityaTotal} saved</span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
              <SearchInput
                value={nityaSearch}
                onChange={(v) => {
                  setNityaPage(1);
                  setNityaSearch(v);
                }}
                placeholder="Search saved prayers, chapters, collections…"
                className="flex-1"
              />
              <div className="flex items-center gap-2 shrink-0">
                <select
                  aria-label="Origin filter"
                  value={nityaOriginFilter}
                  onChange={(e) => {
                    setNityaPage(1);
                    setNityaOriginFilter(e.target.value);
                  }}
                  className="py-2 bg-transparent border-b border-border-strong text-xs focus:outline-none"
                >
                  <option value="all">All Origins</option>
                  <option value="archive">Verified Archive</option>
                  <option value="external_source">External Attributed</option>
                  <option value="ai_composed">AI-Composed</option>
                  <option value="user_created">Personal</option>
                </select>
                <select
                  aria-label="Language filter"
                  value={nityaLangFilter}
                  onChange={(e) => {
                    setNityaPage(1);
                    setNityaLangFilter(e.target.value);
                  }}
                  className="py-2 bg-transparent border-b border-border-strong text-xs focus:outline-none"
                >
                  <option value="all">All Languages</option>
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="hinglish">Hinglish</option>
                  <option value="sa">Sanskrit</option>
                </select>
              </div>
            </div>

            {nityaEntries.length === 0 ? (
              <p className="text-sm text-text-muted font-serif border-y border-border-subtle py-6">
                Save verified scriptures, attributed external chapters (such as Durga Saptashati), or clearly labelled AI-composed devotional prayers through the AI Spiritual Companion.
              </p>
            ) : (
              <div className="divide-y divide-border-subtle border-y border-border-subtle">
                {nityaEntries.map((entry, idx) => {
                  const badge = getProvenanceBadge(entry.verification_status);
                  const expanded = expandedEntryId === entry.id;
                  return (
                    <article key={entry.id} className="py-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[10px] text-accent-gold">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <h3 className="font-display text-2xl font-semibold text-text-primary leading-tight">
                              {entry.title}
                            </h3>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] border font-medium ${badge.className}`}>
                              {badge.label}
                            </span>
                          </div>
                          <p className="text-xs text-text-muted">
                            {entry.content_type} • {entry.collection_name} • {entry.language_code.toUpperCase()}
                            {entry.chapter_or_section ? ` • ${entry.chapter_or_section}` : ''}
                            {entry.chapters_json.length > 0 ? ` • ${entry.chapters_json.length} chapters` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            aria-label="Move entry up"
                            onClick={() => handleMoveEntry(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 text-text-muted hover:text-text-primary disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Move entry down"
                            onClick={() => handleMoveEntry(idx, 1)}
                            disabled={idx === nityaEntries.length - 1}
                            className="p-1.5 text-text-muted hover:text-text-primary disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedEntryId(expanded ? null : entry.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border-subtle text-xs text-text-secondary hover:border-accent-gold"
                          >
                            {expanded ? 'Hide' : 'Read'}
                            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                          <button
                            type="button"
                            aria-label="Edit Nitya entry"
                            onClick={() => openEditEntry(entry)}
                            className="p-1.5 text-text-muted hover:text-text-primary"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Remove Nitya entry"
                            onClick={() => setConfirmTarget({ kind: 'entry', id: entry.id, label: entry.title })}
                            className="p-1.5 text-text-muted hover:text-accent-primary"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {expanded && (
                        <div className="pl-6 space-y-4 pt-2 border-t border-border-subtle/50">
                          {entry.original_text && (
                            <div className="space-y-1">
                              <p className="editorial-eyebrow">Text</p>
                              <p className="font-serif text-sm whitespace-pre-wrap leading-relaxed text-text-primary">
                                {entry.original_text}
                              </p>
                            </div>
                          )}
                          {entry.transliteration && (
                            <div className="space-y-1">
                              <p className="editorial-eyebrow">Transliteration</p>
                              <p className="text-xs italic whitespace-pre-wrap leading-relaxed text-text-secondary">
                                {entry.transliteration}
                              </p>
                            </div>
                          )}
                          {entry.meaning && (
                            <div className="space-y-1">
                              <p className="editorial-eyebrow">Meaning</p>
                              <p className="text-xs whitespace-pre-wrap leading-relaxed text-text-secondary">
                                {entry.meaning}
                              </p>
                            </div>
                          )}
                          {entry.chapters_json.length > 0 && (
                            <div className="space-y-2">
                              <p className="editorial-eyebrow">Chapters ({entry.chapters_json.length})</p>
                              <div className="divide-y divide-border-subtle/60 border-y border-border-subtle/60">
                                {entry.chapters_json.map((ch) => (
                                  <details key={ch.number} className="py-2 group">
                                    <summary className="cursor-pointer text-xs font-medium text-text-primary hover:text-accent-primary">
                                      Chapter {ch.number}: {ch.title}
                                    </summary>
                                    <p className="mt-2 text-xs font-serif whitespace-pre-wrap leading-relaxed text-text-secondary">
                                      {ch.originalText}
                                    </p>
                                  </details>
                                ))}
                              </div>
                            </div>
                          )}
                          <div className="flex flex-wrap items-center gap-4 text-[11px] text-text-muted pt-1">
                            {entry.attribution && <span>{entry.attribution}</span>}
                            {entry.scripture_slug && (
                              <Link
                                href={`/reader/${entry.scripture_slug}`}
                                className="inline-flex items-center gap-1 text-accent-primary hover:underline"
                              >
                                Open full reader →
                              </Link>
                            )}
                            {entry.source_url && (
                              <a
                                href={entry.source_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-accent-gold hover:underline"
                              >
                                Source: {entry.source_name || 'External'} <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            <PaginationBar
              page={nityaPage}
              pageSize={nityaPageSize}
              total={nityaTotal}
              totalPages={nityaTotalPages}
              storageKey="nd_nitya_entries_ps"
              onPageChange={setNityaPage}
              onPageSizeChange={(sz) => {
                setNityaPageSize(sz);
                setNityaPage(1);
              }}
            />
          </section>

          <section className="space-y-3">
            <h2 className="editorial-eyebrow">Saved Prayers &amp; Verse Bookmarks</h2>
            {bookmarks.length === 0 ? (
              <p className="text-sm text-text-muted font-serif border-y border-border-subtle py-6">
                No saved prayers yet. Tap the bookmark icon inside any scripture reader.
              </p>
            ) : (
              <div className="flex flex-wrap gap-3 border-y border-border-subtle py-5">
                {bookmarks.map((b) => (
                  <Link
                    key={`${b.id}-${b.verseNumber ?? 0}`}
                    href={`/reader/${b.scriptureSlug}${b.verseNumber ? `#verse-${b.verseNumber}` : ''}`}
                    className="px-4 py-1.5 rounded-full border border-border-subtle text-xs hover:border-accent-gold transition-colors"
                  >
                    {b.title || b.scriptureSlug.replace(/-/g, ' ')}
                    {b.verseNumber ? ` • v${b.verseNumber}` : ''}
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="editorial-eyebrow">Traditional Daily Collections</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 border-t border-border-subtle">
              {DEFAULT_COLLECTIONS.map((col, idx) => (
                <div
                  key={col.id}
                  className="py-6 border-b border-border-subtle flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="font-mono text-[10px] text-accent-gold block mb-1">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <h3 className="font-display text-2xl font-semibold text-text-primary">
                        {col.name}
                      </h3>
                      <p className="text-xs text-text-secondary font-serif mt-0.5">{col.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => clonePreset(col)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-primary border-b border-border-strong hover:border-accent-primary pb-0.5 shrink-0"
                    >
                      <CopyPlus className="w-3.5 h-3.5" /> Clone
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11px] text-text-muted">
                    {col.slugs.map((slug) => (
                      <Link
                        key={slug}
                        href={`/reader/${slug}`}
                        className="hover:text-accent-primary capitalize transition-colors"
                      >
                        {slug.replace(/-/g, ' ')} →
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Edit Nitya Entry Modal */}
      {editingEntry && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/55" onClick={() => setEditingEntry(null)}>
          <form
            onSubmit={saveEditEntry}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-border-strong bg-bg-elevated p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-text-primary">
                {dict.crud.edit} — {editingEntry.title}
              </h2>
              <button type="button" onClick={() => setEditingEntry(null)} className="text-text-muted hover:text-text-primary">
                <X className="w-4 h-4" />
              </button>
            </div>
            {editingEntry.content_origin === 'archive' && (
              <p className="text-[11px] text-accent-sandalwood border-l-2 border-accent-gold pl-2.5">
                Canonical verified scripture text is protected from editing. You can update its collection and personal meaning notes.
              </p>
            )}
            {editingEntry.content_origin !== 'archive' && (
              <label className="block space-y-1">
                <span className="editorial-eyebrow">Title</span>
                <input
                  required
                  value={editEntryForm.title}
                  onChange={(e) => setEditEntryForm({ ...editEntryForm, title: e.target.value })}
                  className="w-full py-2 bg-transparent border-b border-border-strong text-sm focus:outline-none"
                />
              </label>
            )}
            <label className="block space-y-1">
              <span className="editorial-eyebrow">Collection</span>
              <input
                required
                value={editEntryForm.collectionName}
                onChange={(e) => setEditEntryForm({ ...editEntryForm, collectionName: e.target.value })}
                className="w-full py-2 bg-transparent border-b border-border-strong text-sm focus:outline-none"
              />
            </label>
            {editingEntry.content_origin !== 'archive' && (
              <label className="block space-y-1">
                <span className="editorial-eyebrow">Prayer Text</span>
                <textarea
                  rows={4}
                  value={editEntryForm.originalText}
                  onChange={(e) => setEditEntryForm({ ...editEntryForm, originalText: e.target.value })}
                  className="w-full p-2 bg-transparent border border-border-strong rounded-lg text-xs focus:outline-none"
                />
              </label>
            )}
            <label className="block space-y-1">
              <span className="editorial-eyebrow">Meaning / Notes</span>
              <textarea
                rows={3}
                value={editEntryForm.meaning}
                onChange={(e) => setEditEntryForm({ ...editEntryForm, meaning: e.target.value })}
                className="w-full p-2 bg-transparent border border-border-strong rounded-lg text-xs focus:outline-none"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingEntry(null)} className="px-4 py-2 rounded-full border border-border-strong text-xs">
                {dict.common.cancel}
              </button>
              <button type="submit" className="px-4 py-2 rounded-full bg-accent-primary text-parchment text-xs font-medium">
                {dict.crud.saveChanges}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={confirmTarget ? `Remove "${confirmTarget.label}"?` : ''}
        description={dict.crud.confirmDelete}
        confirmLabel={dict.common.delete}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={() => {
          if (!confirmTarget) return;
          const t = confirmTarget;
          setConfirmTarget(null);
          if (t.kind === 'entry') void handleDeleteEntry(t.id);
          else if (t.kind === 'routine' && t.extra) void handleDelete(t.extra);
          else if (t.kind === 'sankalpa') void deleteSankalpa(t.id);
        }}
      />
    </div>
  );
}
