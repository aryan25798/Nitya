'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { idbGetAll, idbPut } from '@/lib/offline/idb';
import { playBeadClick, playTempleBell } from '@/lib/audio/chimes';
import { useCompanionPageContext } from '@/components/user/CompanionContext';
import { useLanguage } from '@/components/i18n/LanguageContext';

const BEADS_PER_MALA = 108;
const SYNC_EVERY_N_BEADS = 18;
const MANTRAS = [
  'Om Namah Shivaya',
  'Om Namo Bhagavate Vasudevaya',
  'Hare Krishna Hare Rama',
  'Om Gam Ganapataye Namaha',
  'Gayatri Mantra',
  'Shri Ram Jai Ram Jai Jai Ram',
  'Custom Mantra...',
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
  const { dict } = useLanguage();
  const [mantra, setMantra] = useState(MANTRAS[0]!);
  const [customMantra, setCustomMantra] = useState('');
  const [bead, setBead] = useState(0);
  const [malas, setMalas] = useState(0);
  const [goal, setGoal] = useState(1);
  const [soundOn, setSoundOn] = useState(true);
  const [zenMode, setZenMode] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [sumeruBanner, setSumeruBanner] = useState(false);
  const [totalHistoryMalas, setTotalHistoryMalas] = useState(0);
  const lastTapRef = useRef(0);
  const startedAtRef = useRef(Date.now());
  const latestPayloadRef = useRef<MalaSession | null>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unsyncedTapsRef = useRef(0);

  const activeMantra = mantra === 'Custom Mantra...' ? customMantra.trim() || 'Om Namah Shivaya' : mantra;

  useCompanionPageContext({
    page: 'japamala',
    mantra: activeMantra,
    beadCount: bead,
    completedMalas: malas,
  });

  const pushToServer = useCallback((payload: MalaSession, useBeacon = false) => {
    const body = JSON.stringify(payload);
    unsyncedTapsRef.current = 0;
    if (useBeacon && typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon('/api/japamala/sessions', blob);
      return;
    }
    fetch('/api/japamala/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    const sid = `mala_${today}`;
    setSessionId(sid);

    // Load local prefs
    try {
      const savedPrefs = localStorage.getItem('nd_japamala_prefs');
      if (savedPrefs) {
        const p = JSON.parse(savedPrefs) as { goal?: number; mantra?: string; customMantra?: string; soundOn?: boolean };
        if (typeof p.goal === 'number') setGoal(p.goal);
        if (p.mantra) setMantra(p.mantra);
        if (p.customMantra) setCustomMantra(p.customMantra);
        if (typeof p.soundOn === 'boolean') setSoundOn(p.soundOn);
      }
    } catch {
      // ignore storage errors
    }

    // Load server goal if authenticated
    fetch('/api/japamala/goals')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && data.goal) {
          if (data.goal.daily_malas) setGoal(data.goal.daily_malas);
        }
      })
      .catch(() => undefined);

    const load = async () => {
      const saved = await idbGetAll<MalaSession>('japamala_sessions');
      const todayRec = saved.find((s) => s.clientSessionId === sid);
      if (todayRec) {
        setBead(todayRec.beadCount % BEADS_PER_MALA);
        setMalas(todayRec.completedMalas);
        if (MANTRAS.includes(todayRec.mantraName)) {
          setMantra(todayRec.mantraName);
        } else {
          setMantra('Custom Mantra...');
          setCustomMantra(todayRec.mantraName);
        }
      }
      setTotalHistoryMalas(saved.reduce((sum, s) => sum + (s.completedMalas || 0), 0));
    };
    load();

    // Flush unsynced taps safely on tab hide or unload (prevents data loss while avoiding 108 POSTs/mala)
    const flushOnHide = () => {
      if (unsyncedTapsRef.current > 0 && latestPayloadRef.current) {
        pushToServer(latestPayloadRef.current, true);
      }
    };
    document.addEventListener('visibilitychange', flushOnHide);
    window.addEventListener('pagehide', flushOnHide);
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      flushOnHide();
      document.removeEventListener('visibilitychange', flushOnHide);
      window.removeEventListener('pagehide', flushOnHide);
    };
  }, [pushToServer]);

  // Persist prefs & sync goal to backend when changed
  useEffect(() => {
    try {
      localStorage.setItem(
        'nd_japamala_prefs',
        JSON.stringify({ goal, mantra, customMantra, soundOn })
      );
    } catch {
      // ignore
    }
  }, [goal, mantra, customMantra, soundOn]);

  // Optional Screen Wake Lock in Zen Mode
  useEffect(() => {
    if (!zenMode || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    let lock: { release: () => Promise<void> } | null = null;
    (navigator as unknown as { wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> } })
      .wakeLock.request('screen')
      .then((l) => { lock = l; })
      .catch(() => undefined);
    return () => {
      lock?.release().catch(() => undefined);
    };
  }, [zenMode]);

  const persistBatched = useCallback(
    async (nextBead: number, nextMalas: number, nextMantra: string, forceImmediate = false) => {
      const sid = sessionId || `mala_${new Date().toISOString().slice(0, 10)}`;
      const payload: MalaSession = {
        clientSessionId: sid,
        mantraName: nextMantra,
        beadCount: nextMalas * BEADS_PER_MALA + nextBead,
        completedMalas: nextMalas,
        durationSeconds: Math.round((Date.now() - startedAtRef.current) / 1000),
        sessionDate: new Date().toISOString().slice(0, 10),
      };
      latestPayloadRef.current = payload;

      // Always write immediately to local IndexedDB (0 network cost, offline-safe)
      await idbPut('japamala_sessions', payload);

      unsyncedTapsRef.current += 1;
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);

      if (forceImmediate || unsyncedTapsRef.current >= SYNC_EVERY_N_BEADS) {
        pushToServer(payload, false);
      } else {
        idleTimerRef.current = setTimeout(() => {
          if (unsyncedTapsRef.current > 0 && latestPayloadRef.current) {
            pushToServer(latestPayloadRef.current, false);
          }
        }, 15_000);
      }
    },
    [sessionId, pushToServer]
  );

  const handleCount = useCallback(() => {
    const now = Date.now();
    if (now - lastTapRef.current < 90) return;
    lastTapRef.current = now;
    setConfirmReset(false);

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(15);
    }

    if (bead + 1 >= BEADS_PER_MALA) {
      const nextMalas = malas + 1;
      setBead(0);
      setMalas(nextMalas);
      setTotalHistoryMalas((h) => h + 1);
      setSumeruBanner(true);
      setTimeout(() => setSumeruBanner(false), 3600);
      if (soundOn) playTempleBell();
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([40, 60, 40]);
      }
      persistBatched(0, nextMalas, activeMantra, true);
    } else {
      const nextBead = bead + 1;
      setBead(nextBead);
      if (soundOn) playBeadClick();
      persistBatched(nextBead, malas, activeMantra, false);
    }
  }, [bead, malas, soundOn, activeMantra, persistBatched]);

  // Keyboard Space/Enter shortcut in Zen mode or focused page
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleCount();
      } else if (e.code === 'Escape' && zenMode) {
        setZenMode(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleCount, zenMode]);

  const handleGoalChange = (nextGoal: number) => {
    setGoal(nextGoal);
    fetch('/api/japamala/goals', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dailyMalas: nextGoal, preferredMantra: activeMantra }),
    }).catch(() => undefined);
  };

  const handleUndo = () => {
    if (bead > 0) {
      const next = bead - 1;
      setBead(next);
      persistBatched(next, malas, activeMantra, false);
    }
  };

  const handleReset = () => {
    if (!confirmReset && bead >= 5) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 5000);
      return;
    }
    setBead(0);
    setConfirmReset(false);
    persistBatched(0, malas, activeMantra, true);
  };

  const pct = Math.min(100, (bead / BEADS_PER_MALA) * 100);
  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  const containerCls = zenMode
    ? 'fixed inset-0 z-50 bg-bg-page flex flex-col items-center justify-center p-6 text-center space-y-6'
    : 'max-w-xl mx-auto py-4 space-y-6 text-center';

  return (
    <div className={containerCls}>
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-[0.22em] text-accent-sandalwood">{dict.japamala.eyebrow}</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">{dict.japamala.title}</h1>
        {zenMode && <p className="text-sm text-text-secondary font-serif">{activeMantra}</p>}
      </div>

      {!zenMode && (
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
            onChange={(e) => handleGoalChange(Number(e.target.value))}
            className="px-3 py-2 rounded-full border border-border-subtle bg-bg-elevated text-xs"
          >
            {[1, 2, 3, 5, 11, 21].map((g) => (
              <option key={g} value={g}>Goal: {g} Mala{g > 1 ? 's' : ''}</option>
            ))}
          </select>
        </div>
      )}

      {!zenMode && mantra === 'Custom Mantra...' && (
        <input
          type="text"
          value={customMantra}
          onChange={(e) => setCustomMantra(e.target.value)}
          placeholder="Type your sacred mantra..."
          aria-label="Custom mantra"
          className="w-full max-w-sm mx-auto px-4 py-2 rounded-full border border-border-subtle bg-bg-elevated text-sm text-center"
        />
      )}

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
          <span className="text-xs uppercase tracking-[0.2em] text-text-muted">Tap or Press Space</span>
          <span className="font-display text-6xl sm:text-7xl font-semibold text-text-primary tabular-nums" data-testid="japamala-count">
            {bead}
          </span>
          <span className="text-xs text-text-secondary">of 108 beads</span>
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={handleUndo}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-subtle bg-bg-surface text-xs hover:border-accent-gold"
        >
          <Undo2 className="w-3.5 h-3.5" /> Undo
        </button>
        <button
          type="button"
          onClick={() => setSoundOn((v) => !v)}
          aria-label={soundOn ? 'Mute bead chimes' : 'Enable bead chimes'}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-subtle bg-bg-surface text-xs hover:border-accent-gold"
        >
          {soundOn ? <Volume2 className="w-3.5 h-3.5 text-accent-gold" /> : <VolumeX className="w-3.5 h-3.5" />}
          {soundOn ? 'Chime On' : 'Muted'}
        </button>
        <button
          type="button"
          onClick={() => setZenMode((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-subtle bg-bg-surface text-xs hover:border-accent-gold"
        >
          {zenMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          {zenMode ? 'Exit Zen' : 'Zen Mode'}
        </button>
        <button
          type="button"
          onClick={handleReset}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs ${
            confirmReset
              ? 'border-red-500 bg-red-600 text-white'
              : 'border-border-subtle bg-bg-surface hover:border-accent-primary'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {confirmReset ? 'Tap Again to Reset' : 'Reset Mala'}
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 text-center w-full max-w-lg">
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

      {!zenMode && (
        <p className="text-xs text-text-muted">
          Saved instantaneously offline in IndexedDB; synced in smart batches (every 18 beads, on Sumeru completion, or when closing).
        </p>
      )}
    </div>
  );
}
