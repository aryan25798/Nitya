'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CloudUpload,
  CopyPlus,
  Flame,
  Plus,
  Trash2,
} from 'lucide-react';
import { idbDelete, idbGetAll, idbPut } from '@/lib/offline/idb';
import { syncGuestDataToCloud } from '@/lib/offline/sync';
import { useCompanionPageContext } from '@/components/user/CompanionContext';
import { useLanguage } from '@/components/i18n/LanguageContext';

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

    // Also pull cloud routines & bookmarks so AI-created routines via MCP appear automatically!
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
      // offline mode — local IndexedDB remains authoritative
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
  };

  useEffect(() => {
    loadAll();
    fetch('/api/scriptures')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setLibrary((d.items ?? []).map((i: { slug: string; title: string }) => ({ slug: i.slug, title: i.title }))))
      .catch(() => undefined);
    try {
      const raw = localStorage.getItem(SANKALPA_KEY);
      if (raw) setSankalpas(JSON.parse(raw));
    } catch {
      // ignore
    }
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
    const updated = { ...r, completedDates: next };
    await idbPut('routines', updated);
    loadAll();
  };

  const handleDelete = async (r: LocalRoutine) => {
    await idbDelete('routines', r.id);
    if (r.source === 'cloud') {
      fetch(`/api/nitya/routines?id=${encodeURIComponent(r.id)}`, { method: 'DELETE' }).catch(() => undefined);
    }
    loadAll();
  };

  const addSankalpa = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sankalpaTitle.trim()) return;
    const item: SankalpaItem = {
      id: `sk_${Date.now()}`,
      title: sankalpaTitle.trim(),
      targetDays: sankalpaDays,
      completedDates: [],
      startedDate: today,
    };
    saveSankalpas([item, ...sankalpas]);
    setSankalpaTitle('');
  };

  const checkInSankalpa = (id: string) => {
    const next = sankalpas.map((s) => {
      if (s.id !== id) return s;
      const exists = s.completedDates.includes(today);
      const dates = exists ? s.completedDates.filter((d) => d !== today) : [...s.completedDates, today];
      return { ...s, completedDates: dates };
    });
    saveSankalpas(next);
  };

  const deleteSankalpa = (id: string) => {
    saveSankalpas(sankalpas.filter((s) => s.id !== id));
  };

  const handleSync = async () => {
    const res = await syncGuestDataToCloud();
    if (res.ok) {
      setSyncMsg(`Synced safely (routines: ${res.merged?.routines ?? 0}, bookmarks: ${res.merged?.bookmarks ?? 0}, mala sessions: ${res.merged?.japamalaSessions ?? 0})`);
      loadAll();
    } else {
      setSyncMsg(res.error || 'Sign in under Settings to sync your guest data to the cloud.');
    }
    setTimeout(() => setSyncMsg(null), 4000);
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">{dict.nitya.eyebrow}</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold">{dict.nitya.title}</h1>
          <p className="text-sm text-text-secondary">
            {dict.nitya.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSync}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-border-subtle bg-bg-elevated text-xs font-medium hover:border-accent-gold"
        >
          <CloudUpload className="w-4 h-4 text-accent-primary" />
          Sync Local to Cloud
        </button>
      </div>

      {/* Unified Tabs */}
      <div className="flex gap-2 border-b border-border-subtle pb-3">
        <button
          type="button"
          onClick={() => setTab('sadhana')}
          className={`px-4 py-2 rounded-full text-xs font-medium transition ${
            tab === 'sadhana' ? 'bg-accent-primary text-parchment' : 'bg-bg-elevated border border-border-subtle text-text-secondary'
          }`}
        >
          Today&apos;s Sadhana ({routines.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('collections')}
          className={`px-4 py-2 rounded-full text-xs font-medium transition ${
            tab === 'collections' ? 'bg-accent-primary text-parchment' : 'bg-bg-elevated border border-border-subtle text-text-secondary'
          }`}
        >
          Saved &amp; Collections ({bookmarks.length})
        </button>
      </div>

      {syncMsg && (
        <div role="status" className="rounded-xl border border-accent-gold/50 bg-bg-surface px-4 py-3 text-xs text-text-primary">
          {syncMsg}
        </div>
      )}

      {tab === 'sadhana' ? (
        <div className="space-y-8">
          {/* Create Custom Routine */}
          <form
            onSubmit={handleCreateRoutine}
            className="rounded-2xl border border-border-subtle bg-bg-elevated p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
          >
            <div className="md:col-span-2">
              <label htmlFor="routine-name" className="block text-xs text-text-muted mb-1">Routine Name</label>
              <input
                id="routine-name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Morning Hanuman Sadhana"
                className="w-full px-3.5 py-2 rounded-lg border border-border-subtle bg-bg-surface text-sm"
              />
            </div>
            <div>
              <label htmlFor="routine-prayer" className="block text-xs text-text-muted mb-1">First Prayer</label>
              <select
                id="routine-prayer"
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-sm"
              >
                {library.length > 0 ? (
                  library.map((l) => <option key={l.slug} value={l.slug}>{l.title}</option>)
                ) : (
                  <option value="hanuman-chalisa">Hanuman Chalisa</option>
                )}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="time"
                aria-label="Routine time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="w-28 px-2 py-2 rounded-lg border border-border-subtle bg-bg-surface text-sm"
              />
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-accent-primary text-parchment text-sm font-medium"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>
          </form>

          {/* My Custom Routines */}
          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold">My Daily Routines</h2>
            {routines.length === 0 ? (
              <p className="text-sm text-text-muted rounded-xl border border-dashed border-border-subtle p-6">
                No custom routines yet. Create one above, clone a preset under <strong>Saved &amp; Collections</strong>, or ask the AI Companion.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {routines.map((r) => {
                  const completed = (r.completedDates ?? []).includes(today);
                  return (
                    <div key={r.id} className="rounded-xl border border-border-subtle bg-bg-elevated p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display text-xl font-semibold">{r.name}</h3>
                          <p className="text-xs text-text-muted">
                            {r.scheduleType} • {r.scheduledTime || 'Anytime'}
                            {r.source === 'cloud' ? ' • Synced' : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleComplete(r)}
                            aria-label="Mark routine complete"
                            className={`px-2.5 py-1 rounded-full text-xs border inline-flex items-center gap-1 ${
                              completed ? 'bg-emerald-700 text-white border-emerald-700' : 'border-border-subtle bg-bg-surface'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {completed ? 'Done Today' : 'Mark Done'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(r)}
                            aria-label="Delete routine"
                            className="p-1.5 rounded-full text-text-muted hover:text-accent-primary"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        {r.steps.map((s, i) => (
                          <div key={i} className="flex items-center justify-between gap-2 text-xs px-3 py-1.5 rounded-lg bg-bg-surface border border-border-subtle">
                            <Link
                              href={s.scriptureSlug ? `/reader/${s.scriptureSlug}` : '/library'}
                              className="hover:text-accent-primary capitalize truncate"
                            >
                              {i + 1}. {s.title}
                            </Link>
                            {r.steps.length > 1 && (
                              <span className="flex gap-1 shrink-0">
                                <button type="button" aria-label="Move step up" onClick={() => moveStep(r, i, -1)} className="p-0.5 text-text-muted hover:text-text-primary">
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button type="button" aria-label="Move step down" onClick={() => moveStep(r, i, 1)} className="p-0.5 text-text-muted hover:text-text-primary">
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

          {/* Sankalpa & 11 / 21 / 40-Day Anushthan Tracker */}
          <section className="rounded-2xl border border-border-subtle bg-bg-surface p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
                <Flame className="w-5 h-5 text-accent-saffron" /> Sankalpa &amp; Anushthan Vows
              </h2>
              <p className="text-xs text-text-secondary">
                Gentle 11, 21, or 40-day spiritual vows. Missing a day never breaks your Sankalpa — simply resume with devotion.
              </p>
            </div>
            <form onSubmit={addSankalpa} className="flex flex-wrap gap-2">
              <input
                type="text"
                aria-label="Sankalpa vow title"
                value={sankalpaTitle}
                onChange={(e) => setSankalpaTitle(e.target.value)}
                placeholder="e.g., Recite Gayatri 11 times daily"
                className="flex-1 min-w-[200px] px-3.5 py-2 rounded-lg border border-border-subtle bg-bg-elevated text-sm"
              />
              <select
                aria-label="Sankalpa duration"
                value={sankalpaDays}
                onChange={(e) => setSankalpaDays(Number(e.target.value) as 11 | 21 | 40)}
                className="px-3 py-2 rounded-lg border border-border-subtle bg-bg-elevated text-sm"
              >
                <option value={11}>11 Days</option>
                <option value={21}>21 Days</option>
                <option value={40}>40 Days</option>
              </select>
              <button type="submit" className="px-4 py-2 rounded-lg bg-accent-primary text-parchment text-sm font-medium">
                Begin Vow
              </button>
            </form>

            {sankalpas.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {sankalpas.map((sk) => {
                  const doneToday = sk.completedDates.includes(today);
                  const pct = Math.min(100, Math.round((sk.completedDates.length / sk.targetDays) * 100));
                  return (
                    <div key={sk.id} className="rounded-xl border border-border-subtle bg-bg-elevated p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display text-lg font-semibold">{sk.title}</h3>
                          <p className="text-xs text-text-muted">
                            Day {sk.completedDates.length} of {sk.targetDays} ({pct}%)
                          </p>
                        </div>
                        <button type="button" onClick={() => deleteSankalpa(sk.id)} aria-label="Remove Sankalpa" className="text-text-muted hover:text-accent-primary">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="h-2 rounded-full bg-bg-surface overflow-hidden">
                        <div className="h-full bg-accent-saffron transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <button
                        type="button"
                        onClick={() => checkInSankalpa(sk.id)}
                        className={`w-full py-1.5 rounded-full text-xs font-medium border ${
                          doneToday ? 'bg-emerald-700 text-white border-emerald-700' : 'border-border-subtle bg-bg-surface hover:border-accent-gold'
                        }`}
                      >
                        {doneToday ? 'Offered Today ✓' : 'Check In for Today'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Saved Bookmarks */}
          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold">Saved Prayers &amp; Verse Bookmarks</h2>
            {bookmarks.length === 0 ? (
              <p className="text-sm text-text-muted">No saved prayers yet. Tap the bookmark icon inside any scripture reader.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {bookmarks.map((b) => (
                  <Link
                    key={`${b.id}-${b.verseNumber ?? 0}`}
                    href={`/reader/${b.scriptureSlug}${b.verseNumber ? `#verse-${b.verseNumber}` : ''}`}
                    className="px-4 py-2 rounded-full border border-border-subtle bg-bg-elevated text-sm hover:border-accent-gold"
                  >
                    {b.title || b.scriptureSlug.replace(/-/g, ' ')}
                    {b.verseNumber ? ` • v${b.verseNumber}` : ''}
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Default Collections */}
          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold">Traditional Daily Collections</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {DEFAULT_COLLECTIONS.map((col) => (
                <div key={col.id} className="rounded-xl border border-border-subtle bg-bg-surface p-5 space-y-3 flex flex-col">
                  <h3 className="font-display text-xl font-semibold">{col.name}</h3>
                  <p className="text-xs text-text-secondary">{col.desc}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {col.slugs.map((slug) => (
                      <Link
                        key={slug}
                        href={`/reader/${slug}`}
                        className="text-[11px] px-2.5 py-1 rounded-full bg-bg-elevated border border-border-subtle hover:border-accent-gold capitalize"
                      >
                        {slug.replace(/-/g, ' ')}
                      </Link>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => clonePreset(col)}
                    className="mt-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full border border-accent-gold/50 bg-bg-elevated text-xs font-medium hover:bg-accent-gold/10"
                  >
                    <CopyPlus className="w-3.5 h-3.5 text-accent-primary" />
                    Clone to My Routines
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
