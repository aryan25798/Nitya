'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, CloudUpload, Plus, Trash2 } from 'lucide-react';
import { idbDelete, idbGetAll, idbPut } from '@/lib/offline/idb';
import { syncGuestDataToCloud } from '@/lib/offline/sync';

interface LocalRoutine {
  id: string;
  name: string;
  scheduleType: string;
  scheduledTime?: string;
  steps: Array<{ title: string; stepType: string; scriptureSlug?: string; durationMinutes?: number; position: number }>;
  completedDates?: string[];
}

interface LocalBookmark {
  id: string;
  scriptureSlug: string;
  title?: string;
  verseNumber?: number;
}

const DEFAULT_COLLECTIONS = [
  { id: 'pratah', name: 'Pratah (Morning)', desc: 'Gayatri Mantra, Ganesh Stotram, Hanuman Chalisa', slugs: ['gayatri-mantra', 'ganesh-stotram', 'hanuman-chalisa'] },
  { id: 'sandhya', name: 'Sandhya (Evening)', desc: 'Om Jai Jagdish Hare, Lingashtakam, Lakshmi Aarti', slugs: ['om-jai-jagdish-hare', 'lingashtakam', 'lakshmi-aarti'] },
  { id: 'night', name: 'Night Contemplation', desc: 'Bhagavad Gita Ch. 12, Ram Raksha Stotram', slugs: ['bhagavad-gita-chapter-12', 'ram-raksha-stotram'] },
  { id: 'monday', name: 'Monday (Somvar)', desc: 'Mahamrityunjaya Mantra & Lingashtakam', slugs: ['mahamrityunjaya-mantra', 'lingashtakam'] },
  { id: 'tuesday', name: 'Tuesday (Mangalvar)', desc: 'Hanuman Chalisa', slugs: ['hanuman-chalisa'] },
  { id: 'friday', name: 'Friday (Shukravar)', desc: 'Shri Suktam & Lakshmi Aarti', slugs: ['shri-suktam', 'lakshmi-aarti'] },
];

export default function MyNityaPage() {
  const [routines, setRoutines] = useState<LocalRoutine[]>([]);
  const [bookmarks, setBookmarks] = useState<LocalBookmark[]>([]);
  const [newName, setNewName] = useState('');
  const [newTime, setNewTime] = useState('07:00');
  const [selectedSlug, setSelectedSlug] = useState('hanuman-chalisa');
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);

  const loadAll = async () => {
    const [localR, localB] = await Promise.all([
      idbGetAll<LocalRoutine>('routines'),
      idbGetAll<LocalBookmark>('bookmarks'),
    ]);
    setRoutines(localR);
    setBookmarks(localB);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const routine: LocalRoutine = {
      id: `rt_${Date.now()}`,
      name: newName.trim(),
      scheduleType: 'daily',
      scheduledTime: newTime,
      steps: [{ title: selectedSlug.replace(/-/g, ' '), stepType: 'scripture', scriptureSlug: selectedSlug, durationMinutes: 8, position: 0 }],
      completedDates: [],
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

  const toggleComplete = async (r: LocalRoutine) => {
    const done = r.completedDates ?? [];
    const next = done.includes(today) ? done.filter((d) => d !== today) : [...done, today];
    const updated = { ...r, completedDates: next };
    await idbPut('routines', updated);
    loadAll();
  };

  const handleDelete = async (id: string) => {
    await idbDelete('routines', id);
    loadAll();
  };

  const handleSync = async () => {
    const res = await syncGuestDataToCloud();
    if (res.ok) {
      setSyncMsg(`Synced safely (routines: ${res.merged?.routines ?? 0}, bookmarks: ${res.merged?.bookmarks ?? 0}, mala sessions: ${res.merged?.japamalaSessions ?? 0})`);
    } else {
      setSyncMsg(res.error || 'Sign in under Settings to sync your guest data to the cloud.');
    }
    setTimeout(() => setSyncMsg(null), 4000);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">My Nitya</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold">Daily Spiritual Routines</h1>
          <p className="text-sm text-text-secondary">
            Works seamlessly in guest mode offline. Sign in anytime to merge local and cloud routines safely.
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

      {syncMsg && (
        <div role="status" className="rounded-xl border border-accent-gold/50 bg-bg-surface px-4 py-3 text-xs text-text-primary">
          {syncMsg}
        </div>
      )}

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
          <label htmlFor="routine-prayer" className="block text-xs text-text-muted mb-1">Prayer</label>
          <select
            id="routine-prayer"
            value={selectedSlug}
            onChange={(e) => setSelectedSlug(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-sm"
          >
            <option value="hanuman-chalisa">Hanuman Chalisa</option>
            <option value="gayatri-mantra">Gayatri Mantra</option>
            <option value="mahamrityunjaya-mantra">Mahamrityunjaya Mantra</option>
            <option value="ganesh-stotram">Ganesh Stotram</option>
            <option value="om-jai-jagdish-hare">Om Jai Jagdish Hare</option>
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
        <h2 className="font-display text-2xl font-semibold">My Custom Routines</h2>
        {routines.length === 0 ? (
          <p className="text-sm text-text-muted rounded-xl border border-dashed border-border-subtle p-6">
            No custom routines yet. Add your first daily prayer routine above.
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
                      <p className="text-xs text-text-muted">{r.scheduleType} • {r.scheduledTime || 'Anytime'}</p>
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
                        onClick={() => handleDelete(r.id)}
                        aria-label="Delete routine"
                        className="p-1.5 rounded-full text-text-muted hover:text-accent-primary"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {r.steps.map((s, i) => (
                      <Link
                        key={i}
                        href={s.scriptureSlug ? `/reader/${s.scriptureSlug}` : '/library'}
                        className="text-xs px-2.5 py-1 rounded-full bg-bg-surface border border-border-subtle hover:border-accent-gold capitalize"
                      >
                        {s.title}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Saved Bookmarks */}
      {bookmarks.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold">Saved Prayers</h2>
          <div className="flex flex-wrap gap-2">
            {bookmarks.map((b) => (
              <Link
                key={b.id}
                href={`/reader/${b.scriptureSlug}`}
                className="px-4 py-2 rounded-full border border-border-subtle bg-bg-elevated text-sm hover:border-accent-gold"
              >
                {b.title || b.scriptureSlug.replace(/-/g, ' ')}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Default Collections */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl font-semibold">Traditional Daily Collections</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {DEFAULT_COLLECTIONS.map((col) => (
            <div key={col.id} className="rounded-xl border border-border-subtle bg-bg-surface p-5 space-y-3">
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
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
