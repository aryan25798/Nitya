'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

  const activeMantra =
    mantra === 'Custom Mantra...' ? customMantra.trim() || 'Om Namah Shivaya' : mantra;

  useCompanionPageContext({
    page: 'japamala',
    mantra: activeMantra,
    beadCount: bead,
    completedMalas: malas,
  });

  // Precompute 108 bead coordinates on the circular mala
  const beads = useMemo(() => {
    const cx = 160;
    const cy = 160;
    const r = 132;
    return Array.from({ length: BEADS_PER_MALA }, (_, i) => {
      const angle = (i / BEADS_PER_MALA) * Math.PI * 2 - Math.PI / 2;
      return {
        index: i + 1,
        x: cx + r * Math.cos(angle),
        y: cy + r * Math.sin(angle),
        isMajor: (i + 1) % 27 === 0,
      };
    });
  }, []);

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

    try {
      const savedPrefs = localStorage.getItem('nd_japamala_prefs');
      if (savedPrefs) {
        const p = JSON.parse(savedPrefs) as {
          goal?: number;
          mantra?: string;
          customMantra?: string;
          soundOn?: boolean;
        };
        if (typeof p.goal === 'number') setGoal(p.goal);
        if (p.mantra) setMantra(p.mantra);
        if (p.customMantra) setCustomMantra(p.customMantra);
        if (typeof p.soundOn === 'boolean') setSoundOn(p.soundOn);
      }
    } catch {
      // ignore
    }

    fetch('/api/japamala/goals')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.goal?.daily_malas) setGoal(data.goal.daily_malas);
      })
      .catch(() => undefined);

    const load = async () => {
      const saved = await idbGetAll<MalaSession>('japamala_sessions');
      const todayRec = saved.find((s) => s.clientSessionId === sid);
      if (todayRec) {
        setBead(todayRec.beadCount % BEADS_PER_MALA);
        setMalas(todayRec.completedMalas);
        if (MANTRAS.includes(todayRec.mantraName)) setMantra(todayRec.mantraName);
        else {
          setMantra('Custom Mantra...');
          setCustomMantra(todayRec.mantraName);
        }
      }
      setTotalHistoryMalas(saved.reduce((sum, s) => sum + (s.completedMalas || 0), 0));
    };
    load();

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

  useEffect(() => {
    if (!zenMode || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    let lock: { release: () => Promise<void> } | null = null;
    (navigator as unknown as { wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> } })
      .wakeLock.request('screen')
      .then((l) => {
        lock = l;
      })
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

    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(15);

    if (bead + 1 >= BEADS_PER_MALA) {
      const nextMalas = malas + 1;
      setBead(0);
      setMalas(nextMalas);
      setTotalHistoryMalas((h) => h + 1);
      setSumeruBanner(true);
      setTimeout(() => setSumeruBanner(false), 3600);
      if (soundOn) playTempleBell();
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([40, 60, 40]);
      persistBatched(0, nextMalas, activeMantra, true);
    } else {
      const nextBead = bead + 1;
      setBead(nextBead);
      if (soundOn) playBeadClick();
      persistBatched(nextBead, malas, activeMantra, false);
    }
  }, [bead, malas, soundOn, activeMantra, persistBatched]);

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

  const malaRing = (
    <button
      type="button"
      onClick={handleCount}
      aria-label={`Count bead. Currently ${bead} of 108.`}
      className={`relative w-[min(80vw,320px)] sm:w-[360px] aspect-square rounded-full active:scale-[0.98] transition-transform flex flex-col items-center justify-center select-none touch-manipulation ${
        zenMode
          ? 'bg-[#1b1612] border border-[#d4a853]/30 shadow-[0_30px_90px_-20px_rgba(0,0,0,0.8)]'
          : 'bg-bg-elevated border border-border-subtle shadow-[0_24px_60px_-24px_rgba(29,23,19,0.18)]'
      }`}
    >
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 320 320"
        aria-hidden="true"
      >
        {/* Subtle linking cord */}
        <circle
          cx="160"
          cy="160"
          r="132"
          fill="none"
          stroke={zenMode ? 'rgba(212,168,83,0.18)' : 'var(--border-subtle)'}
          strokeWidth="1"
        />
        {/* 108 Individual Beads */}
        {beads.map((b) => {
          const counted = b.index <= bead;
          const isCurrent = b.index === bead;
          return (
            <circle
              key={b.index}
              cx={b.x}
              cy={b.y}
              r={isCurrent ? 4.4 : b.isMajor ? 3.5 : 2.5}
              fill={
                counted
                  ? zenMode
                    ? '#d4a853'
                    : 'var(--accent-primary)'
                  : zenMode
                    ? 'rgba(245,239,230,0.22)'
                    : 'var(--border-strong)'
              }
              style={{ transition: 'fill 160ms ease, r 160ms ease' }}
            />
          );
        })}
        {/* Prominent Sumeru Crown Bead at 12 o'clock */}
        <circle
          cx="160"
          cy="16"
          r="6.5"
          fill={zenMode ? '#e5be6d' : 'var(--accent-gold)'}
          stroke={zenMode ? '#1b1612' : 'var(--bg-elevated)'}
          strokeWidth="2"
        />
      </svg>

      <span
        className={`text-[10px] uppercase tracking-[0.24em] mb-1 ${
          zenMode ? 'text-[#b5a48e]' : 'text-text-muted'
        }`}
      >
        Tap or Press Space
      </span>
      <span
        data-testid="japamala-count"
        className={`font-display text-6xl sm:text-8xl font-semibold leading-none tabular-nums ${
          zenMode ? 'text-[#f5efe6]' : 'text-text-primary'
        }`}
      >
        {bead}
      </span>
      <span
        className={`text-xs mt-2 ${zenMode ? 'text-[#c4b49f]' : 'text-text-secondary'}`}
      >
        of 108 beads
      </span>
    </button>
  );

  if (zenMode) {
    return (
      <div className="fixed inset-0 z-50 bg-[#130f0c] text-[#f5efe6] flex flex-col items-center justify-center p-6 safe-top safe-bottom text-center space-y-6 sm:space-y-8">
        <div className="space-y-1">
          <p className="text-[11px] uppercase tracking-[0.28em] text-[#d4a853]">
            {dict.japamala.eyebrow}
          </p>
          <p className="font-display text-2xl text-[#f5efe6]">{activeMantra}</p>
        </div>
        {malaRing}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleUndo}
            className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-full border border-white/15 text-xs text-[#e0d3c1] hover:border-[#d4a853]"
          >
            <Undo2 className="w-3.5 h-3.5" /> Undo
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            aria-label={soundOn ? 'Mute bead chimes' : 'Enable bead chimes'}
            className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-full border border-white/15 text-xs text-[#e0d3c1] hover:border-[#d4a853]"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5 text-[#d4a853]" /> : <VolumeX className="w-3.5 h-3.5" />}
            {soundOn ? 'Chime On' : 'Muted'}
          </button>
          <button
            type="button"
            onClick={() => setZenMode(false)}
            className="inline-flex items-center gap-1.5 px-5 min-h-[44px] rounded-full bg-[#d4a853] text-[#161210] text-xs font-semibold"
          >
            <Minimize2 className="w-3.5 h-3.5" /> Exit Zen
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-subtle pb-6">
        <div className="space-y-2">
          <p className="editorial-eyebrow">{dict.japamala.eyebrow}</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-text-primary">
            {dict.japamala.title}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setZenMode(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-border-strong text-xs font-medium text-text-primary hover:border-accent-gold transition-colors"
        >
          <Maximize2 className="w-3.5 h-3.5 text-accent-gold" /> Zen Mode
        </button>
      </div>

      {sumeruBanner && (
        <div
          role="status"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-accent-gold/15 border border-accent-gold text-sm font-medium text-text-primary"
        >
          <Sparkles className="w-4 h-4 text-accent-saffron" />
          Sumeru Complete — {malas} Mala{malas > 1 ? 's' : ''} Completed Today
        </div>
      )}

      {/* Asymmetric Desktop Layout: Left 108-Bead Instrument / Right Sadhana Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-7 flex flex-col items-center gap-6">
          {malaRing}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleUndo}
              className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-full border border-border-subtle text-xs text-text-secondary hover:text-text-primary hover:border-accent-gold transition-colors"
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </button>
            <button
              type="button"
              onClick={() => setSoundOn((v) => !v)}
              aria-label={soundOn ? 'Mute bead chimes' : 'Enable bead chimes'}
              className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-full border border-border-subtle text-xs text-text-secondary hover:text-text-primary hover:border-accent-gold transition-colors"
            >
              {soundOn ? <Volume2 className="w-3.5 h-3.5 text-accent-gold" /> : <VolumeX className="w-3.5 h-3.5" />}
              {soundOn ? 'Chime On' : 'Muted'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className={`inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-full border text-xs transition-colors ${
                confirmReset
                  ? 'border-red-500 bg-red-600 text-white'
                  : 'border-border-subtle text-text-secondary hover:border-accent-primary hover:text-accent-primary'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {confirmReset ? 'Tap Again to Reset' : 'Reset Mala'}
            </button>
          </div>
        </div>

        {/* Right Hairline-Ruled Mantra & Progress Ledger */}
        <div className="lg:col-span-5 space-y-7">
          <div className="space-y-4">
            <div>
              <label htmlFor="japa-mantra" className="editorial-eyebrow block mb-1.5">
                Active Mantra
              </label>
              <select
                id="japa-mantra"
                aria-label="Select mantra"
                value={mantra}
                onChange={(e) => setMantra(e.target.value)}
                className="w-full py-2.5 bg-transparent border-b border-border-strong focus:border-accent-primary text-base font-display font-semibold text-text-primary focus:outline-none"
              >
                {MANTRAS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {mantra === 'Custom Mantra...' && (
              <input
                type="text"
                value={customMantra}
                onChange={(e) => setCustomMantra(e.target.value)}
                placeholder="Type your sacred mantra..."
                aria-label="Custom mantra"
                className="w-full py-2 bg-transparent border-b border-border-strong text-sm text-text-primary focus:outline-none"
              />
            )}

            <div>
              <label htmlFor="japa-goal" className="editorial-eyebrow block mb-1.5">
                Daily Mala Goal
              </label>
              <select
                id="japa-goal"
                aria-label="Daily mala goal"
                value={goal}
                onChange={(e) => handleGoalChange(Number(e.target.value))}
                className="w-full py-2.5 bg-transparent border-b border-border-strong focus:border-accent-primary text-sm text-text-primary focus:outline-none"
              >
                {[1, 2, 3, 5, 11, 21].map((g) => (
                  <option key={g} value={g}>
                    Goal: {g} Mala{g > 1 ? 's' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <dl className="divide-y divide-border-subtle border-y border-border-subtle">
            <div className="py-4 flex items-baseline justify-between">
              <dt className="text-xs uppercase tracking-[0.16em] text-text-muted">Today&apos;s Malas</dt>
              <dd className="font-display text-3xl font-semibold text-text-primary tabular-nums">
                {malas} <span className="text-lg text-text-muted">/ {goal}</span>
              </dd>
            </div>
            <div className="py-4 flex items-baseline justify-between">
              <dt className="text-xs uppercase tracking-[0.16em] text-text-muted">Total Beads</dt>
              <dd className="font-display text-3xl font-semibold text-text-primary tabular-nums">
                {malas * 108 + bead}
              </dd>
            </div>
            <div className="py-4 flex items-baseline justify-between">
              <dt className="text-xs uppercase tracking-[0.16em] text-text-muted">Recorded Malas</dt>
              <dd className="font-display text-3xl font-semibold text-text-primary tabular-nums">
                {totalHistoryMalas}
              </dd>
            </div>
          </dl>

          <p className="text-xs text-text-muted leading-relaxed">
            Every bead saves immediately to offline IndexedDB and syncs cleanly in batches of 18 beads, on Sumeru completion, or when closing the tab.
          </p>
        </div>
      </div>
    </div>
  );
}
