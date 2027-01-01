'use client';

import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Undo2, Sparkles } from 'lucide-react';
import { idbGetAll, idbPut } from '@/lib/offline/idb';

const BEADS_PER_MALA = 108;
const MANTRAS = [
  'Om Namah Shivaya',
  'Om Namo Bhagavate Vasudevaya',
  'Hare Krishna Hare Rama',
  'Om Gam Ganapataye Namaha',
  'Gayatri Mantra',
  'Shri Ram Jai Ram Jai Jai Ram',
];

interface MalaSession {
  clientSessionId: string;
  mantraName: string;
  beadCount: number;
  completedMalas: number;
  durationSeconds: number;
  sessionDate: string;
}

export default function JapamalaPage() {
  const [mantra, setMantra] = useState(MANTRAS[0]!);
  const [bead, setBead] = useState(0);
  const [malas, setMalas] = useState(0);
  const [goal, setGoal] = useState(1);
  const [sessionId, setSessionId] = useState('');
  const [sumeruBanner, setSumeruBanner] = useState(false);
  const [totalHistoryMalas, setTotalHistoryMalas] = useState(0);
  const lastTapRef = useRef(0);
  const startedAtRef = useRef(Date.now());

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    const sid = `mala_${today}`;
    setSessionId(sid);

    const load = async () => {
      const saved = await idbGetAll<MalaSession>('japamala_sessions');
      const todayRec = saved.find((s) => s.clientSessionId === sid);
      if (todayRec) {
        setBead(todayRec.beadCount % BEADS_PER_MALA);
        setMalas(todayRec.completedMalas);
        setMantra(todayRec.mantraName);
      }
      setTotalHistoryMalas(saved.reduce((sum, s) => sum + (s.completedMalas || 0), 0));
    };
    load();
  }, []);

  const persist = async (nextBead: number, nextMalas: number, nextMantra: string) => {
    const sid = sessionId || `mala_${new Date().toISOString().slice(0, 10)}`;
    const payload: MalaSession = {
      clientSessionId: sid,
      mantraName: nextMantra,
      beadCount: nextMalas * BEADS_PER_MALA + nextBead,
      completedMalas: nextMalas,
      durationSeconds: Math.round((Date.now() - startedAtRef.current) / 1000),
      sessionDate: new Date().toISOString().slice(0, 10),
    };
    await idbPut('japamala_sessions', payload);
    fetch('/api/japamala/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => undefined);
  };

  const handleCount = () => {
    const now = Date.now();
    // Debounce accidental double-tap within 90ms
    if (now - lastTapRef.current < 90) return;
    lastTapRef.current = now;

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(15);
    }

    if (bead + 1 >= BEADS_PER_MALA) {
      const nextMalas = malas + 1;
      setBead(0);
      setMalas(nextMalas);
      setTotalHistoryMalas((h) => h + 1);
      setSumeruBanner(true);
      setTimeout(() => setSumeruBanner(false), 3200);
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([40, 60, 40]);
      }
      persist(0, nextMalas, mantra);
    } else {
      const nextBead = bead + 1;
      setBead(nextBead);
      persist(nextBead, malas, mantra);
    }
  };

  const handleUndo = () => {
    if (bead > 0) {
      const next = bead - 1;
      setBead(next);
      persist(next, malas, mantra);
    }
  };

  const handleReset = () => {
    setBead(0);
    persist(0, malas, mantra);
  };

  const pct = Math.min(100, (bead / BEADS_PER_MALA) * 100);
  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div className="max-w-xl mx-auto py-4 space-y-6 text-center">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-[0.22em] text-accent-sandalwood">Digital Japamala</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">108-Bead Sacred Counter</h1>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <select
          aria-label="Select mantra"
          value={mantra}
          onChange={(e) => setMantra(e.target.value)}
          className="px-4 py-2 rounded-full border border-border-subtle bg-bg-elevated text-sm"
        >
          {MANTRAS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <select
          aria-label="Daily mala goal"
          value={goal}
          onChange={(e) => setGoal(Number(e.target.value))}
          className="px-3 py-2 rounded-full border border-border-subtle bg-bg-elevated text-xs"
        >
          {[1, 2, 3, 5, 11, 21].map((g) => (
            <option key={g} value={g}>Goal: {g} Mala{g > 1 ? 's' : ''}</option>
          ))}
        </select>
      </div>

      {sumeruBanner && (
        <div
          role="status"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent-gold/20 border border-accent-gold text-sm font-medium"
        >
          <Sparkles className="w-4 h-4 text-accent-saffron" />
          Sumeru Complete — {malas} Mala{malas > 1 ? 's' : ''} Completed Today!
        </div>
      )}

      {/* Tactile 108-Bead Circular Counter */}
      <div className="flex justify-center py-2">
        <button
          type="button"
          onClick={handleCount}
          aria-label={`Count bead. Currently ${bead} of 108.`}
          className="relative w-72 h-72 sm:w-80 sm:h-80 rounded-full bg-bg-elevated border border-border-subtle shadow-sanctuary active:scale-[0.98] transition-transform flex flex-col items-center justify-center select-none"
        >
          <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 260 260" aria-hidden="true">
            <circle cx="130" cy="130" r={radius} fill="none" stroke="var(--border-subtle)" strokeWidth="8" />
            <circle
              cx="130"
              cy="130"
              r={radius}
              fill="none"
              stroke="var(--accent-saffron)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 180ms ease' }}
            />
          </svg>
          <span className="text-xs uppercase tracking-[0.2em] text-text-muted">Tap to Chant</span>
          <span className="font-display text-6xl sm:text-7xl font-semibold text-text-primary tabular-nums" data-testid="japamala-count">
            {bead}
          </span>
          <span className="text-xs text-text-secondary">of 108 beads</span>
        </button>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={handleUndo}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-subtle bg-bg-surface text-xs hover:border-accent-gold"
        >
          <Undo2 className="w-3.5 h-3.5" /> Undo
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-subtle bg-bg-surface text-xs hover:border-accent-primary"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset Current Mala
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl border border-border-subtle bg-bg-elevated p-4">
          <span className="block text-xs text-text-muted">Today&apos;s Malas</span>
          <span className="font-display text-2xl font-semibold">{malas} / {goal}</span>
        </div>
        <div className="rounded-xl border border-border-subtle bg-bg-elevated p-4">
          <span className="block text-xs text-text-muted">Total Beads</span>
          <span className="font-display text-2xl font-semibold">{malas * 108 + bead}</span>
        </div>
        <div className="rounded-xl border border-border-subtle bg-bg-elevated p-4">
          <span className="block text-xs text-text-muted">Recorded Malas</span>
          <span className="font-display text-2xl font-semibold">{totalHistoryMalas}</span>
        </div>
      </div>

      <p className="text-xs text-text-muted">
        Progress is automatically persisted offline in IndexedDB and safely merged when signed in.
      </p>
    </div>
  );
}
