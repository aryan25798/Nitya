'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarPlus, CheckCircle2, Download, LogOut, Pause, Play, Trash2 } from 'lucide-react';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { getStorageEstimate, idbClearAll } from '@/lib/offline/idb';
import { buildDailyPrayerIcs, downloadIcsFile } from '@/lib/reminders/ics';
import { useCompanionPageContext } from '@/components/user/CompanionContext';
import { useLanguage } from '@/components/i18n/LanguageContext';
import LanguageSelector from '@/components/i18n/LanguageSelector';
import { LANGUAGE_META, SUPPORTED_LANGUAGES, type AppLanguage } from '@/lib/i18n/types';
import { getLocalizedReminderMessage } from '@/lib/i18n/reminders';

interface UserInfo {
  id: string;
  email: string;
  displayName: string;
  emailVerified?: boolean;
  authProvider?: string;
}

interface Reminder {
  id: string;
  title: string;
  time_of_day: string;
  status: string;
}

export default function SettingsPage() {
  useCompanionPageContext({ page: 'settings' });
  const { language, aiLanguage, translationLanguage, setPreferences, dict } = useLanguage();
  const router = useRouter();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [cityInput, setCityInput] = useState('New Delhi');
  const [savingProfile, setSavingProfile] = useState(false);
  const [confirmReminderId, setConfirmReminderId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [storage, setStorage] = useState({ usedBytes: 0, quotaBytes: 0 });
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [remTitle, setRemTitle] = useState('Morning Hanuman Chalisa');
  const [remTime, setRemTime] = useState('07:00');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletePhrase, setDeletePhrase] = useState('');
  const [showDeleteForm, setShowDeleteForm] = useState(false);

  const refresh = async () => {
    const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
    if (meRes.status === 401) {
      router.replace('/login?next=/settings');
      return;
    }
    const me = await meRes.json().catch(() => ({ authenticated: false }));
    setUser(me.authenticated ? me.user : null);
    if (me.authenticated) {
      setDisplayNameInput(me.user.displayName || '');
      const [rem, pref] = await Promise.all([
        fetch('/api/reminders?pageSize=50', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : { items: [] }))
          .catch(() => ({ items: [] })),
        fetch('/api/user/preferences', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);
      setReminders(rem.items ?? []);
      if (pref?.city) setCityInput(pref.city);
    }
    setStorage(await getStorageEstimate());
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
    router.refresh();
  };

  const addReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: remTitle, timeOfDay: remTime, scriptureSlug: 'hanuman-chalisa' }),
    });
    if (res.ok) {
      setMessage('Reminder saved.');
      void refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setMessage(data.error || 'Could not save reminder.');
    }
  };

  const deleteReminder = async (id: string) => {
    await fetch(`/api/reminders/${id}`, { method: 'DELETE' });
    setConfirmReminderId(null);
    void refresh();
  };

  const toggleReminderStatus = async (r: Reminder) => {
    const nextStatus = r.status === 'active' ? 'paused' : 'active';
    const res = await fetch(`/api/reminders/${r.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setMessage(`Reminder ${nextStatus === 'active' ? 'resumed' : 'paused'}.`);
      void refresh();
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (displayNameInput.trim().length < 2) return;
    setSavingProfile(true);
    try {
      const res = await fetch('/api/user/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: displayNameInput.trim(), city: cityInput.trim() || 'New Delhi' }),
      });
      if (res.ok) {
        setMessage(dict.crud.saved);
        void refresh();
      } else {
        setMessage('Could not update profile.');
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const clearOffline = async () => {
    await idbClearAll();
    setMessage('Local offline cache cleared.');
    void refresh();
  };

  const handleExportData = async () => {
    setMessage(null);
    const res = await fetch('/api/auth/export');
    if (!res.ok) {
      setMessage('Could not export personal data. Please sign in again.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nityadham-personal-data.json';
    a.click();
    URL.revokeObjectURL(url);
    setMessage('Personal data export downloaded (DPDP Act 2023).');
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const res = await fetch('/api/auth/account', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: deletePassword, confirmPhrase: deletePhrase }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage(data.error || 'Account deletion failed.');
      return;
    }
    await idbClearAll().catch(() => undefined);
    router.replace('/login');
    router.refresh();
  };

  return (
    <div className="space-y-4 pb-16">
      {/* Header */}
      <div className="space-y-2 border-b border-border-subtle pb-6">
        <p className="editorial-eyebrow">{dict.settings.eyebrow}</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-text-primary">
          {dict.settings.title}
        </h1>
      </div>

      {message && (
        <div role="status" className="border-l-2 border-accent-gold pl-3 py-1.5 text-xs text-text-primary">
          {message}
        </div>
      )}

      {/* 2-Column Editorial Preferences Sheet (Zero Stacked Card Boxes) */}
      <div className="divide-y divide-border-subtle">
        {/* 01 — Language & Script */}
        <section className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
          <div className="lg:col-span-4 space-y-1.5">
            <span className="font-mono text-[11px] text-accent-gold">01</span>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-text-primary">
              {dict.settings.languageTitle}
            </h2>
            <p className="text-xs text-text-secondary font-serif leading-relaxed">
              {dict.settings.languageSubtitle}
            </p>
          </div>
          <div className="lg:col-span-8 space-y-6">
            <div className="space-y-2">
              <p className="editorial-eyebrow">{dict.settings.uiLanguageLabel}</p>
              <LanguageSelector
                variant="cards"
                value={language}
                ariaLabel={dict.settings.uiLanguageLabel}
                onChange={async (next) => {
                  const ok = await setPreferences({ preferredLanguage: next, syncAllLanguages: false });
                  setMessage(ok ? dict.settings.languageSaved : dict.errors.network);
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <label className="space-y-1.5 block">
                <span className="editorial-eyebrow block">{dict.settings.aiLanguageLabel}</span>
                <select
                  value={aiLanguage}
                  onChange={async (e) => {
                    const ok = await setPreferences({ aiLanguage: e.target.value as AppLanguage });
                    setMessage(ok ? dict.settings.languageSaved : dict.errors.network);
                  }}
                  className="w-full py-2.5 bg-transparent border-b border-border-strong text-sm text-text-primary focus:outline-none"
                >
                  {SUPPORTED_LANGUAGES.map((code) => (
                    <option key={code} value={code}>
                      {LANGUAGE_META[code].displayLabel}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 block">
                <span className="editorial-eyebrow block">{dict.settings.translationLanguageLabel}</span>
                <select
                  value={translationLanguage}
                  onChange={async (e) => {
                    const ok = await setPreferences({ translationLanguage: e.target.value as AppLanguage });
                    setMessage(ok ? dict.settings.languageSaved : dict.errors.network);
                  }}
                  className="w-full py-2.5 bg-transparent border-b border-border-strong text-sm text-text-primary focus:outline-none"
                >
                  {SUPPORTED_LANGUAGES.map((code) => (
                    <option key={code} value={code}>
                      {LANGUAGE_META[code].displayLabel}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <p className="text-xs text-text-secondary border-l-2 border-accent-gold/60 pl-3 py-1">
              <span className="uppercase tracking-[0.14em] text-[10px] text-text-muted block mb-0.5">
                {dict.settings.reminderPreviewLabel}
              </span>
              {getLocalizedReminderMessage(remTitle, remTime, language)}
            </p>
          </div>
        </section>

        {/* 02 — Devotee Account */}
        <section className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
          <div className="lg:col-span-4 space-y-1.5">
            <span className="font-mono text-[11px] text-accent-gold">02</span>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-text-primary">
              Devotee Account
            </h2>
            <p className="text-xs text-text-secondary font-serif">
              Verified identity and active session controls.
            </p>
          </div>
          <div className="lg:col-span-8">
            {user ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="font-display text-2xl font-semibold text-text-primary">
                      {user.displayName}
                    </p>
                    <p className="text-xs text-text-muted">{user.email}</p>
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verified Email
                      </span>
                      <span className="text-text-muted capitalize">
                        • {user.authProvider === 'google' ? 'Google Sign-In' : 'Email & Password'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-strong text-xs hover:border-accent-primary hover:text-accent-primary transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </button>
                </div>

                <form onSubmit={saveProfile} className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end pt-3 border-t border-border-subtle">
                  <label className="sm:col-span-5 space-y-1 block">
                    <span className="editorial-eyebrow">Display Name</span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={displayNameInput}
                      onChange={(e) => setDisplayNameInput(e.target.value)}
                      className="w-full py-2 bg-transparent border-b border-border-strong focus:border-accent-primary text-sm focus:outline-none"
                    />
                  </label>
                  <label className="sm:col-span-4 space-y-1 block">
                    <span className="editorial-eyebrow">Panchang City</span>
                    <input
                      type="text"
                      required
                      value={cityInput}
                      onChange={(e) => setCityInput(e.target.value)}
                      className="w-full py-2 bg-transparent border-b border-border-strong focus:border-accent-primary text-sm focus:outline-none"
                    />
                  </label>
                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="px-4 py-2 rounded-full bg-accent-primary text-parchment text-xs font-medium disabled:opacity-50"
                    >
                      {savingProfile ? dict.common.saving : dict.crud.saveChanges}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <p className="text-xs text-text-muted">Loading your verified profile…</p>
            )}
          </div>
        </section>

        {/* 03 — Daily Prayer Reminders */}
        <section className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
          <div className="lg:col-span-4 space-y-1.5">
            <span className="font-mono text-[11px] text-accent-gold">03</span>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-text-primary">
              Daily Prayer Reminders
            </h2>
            <p className="text-xs text-text-secondary font-serif">
              Schedule quiet alerts or export recurring `.ics` calendar invites.
            </p>
          </div>
          <div className="lg:col-span-8 space-y-5">
            <form onSubmit={addReminder} className="flex flex-wrap items-end gap-4">
              <input
                type="text"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                aria-label="Reminder title"
                className="flex-1 min-w-[180px] py-2 bg-transparent border-b border-border-strong focus:border-accent-primary text-sm focus:outline-none"
              />
              <input
                type="time"
                value={remTime}
                onChange={(e) => setRemTime(e.target.value)}
                aria-label="Reminder time"
                className="py-2 bg-transparent border-b border-border-strong text-sm focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-accent-primary text-parchment text-xs font-medium"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadIcsFile(
                    'nityadham-daily-prayer.ics',
                    buildDailyPrayerIcs({ title: remTitle, timeOfDay: remTime })
                  )
                }
                className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-accent-primary border-b border-border-strong pb-1"
              >
                <CalendarPlus className="w-3.5 h-3.5" /> Export .ics
              </button>
            </form>
            {reminders.length > 0 && (
              <div className="divide-y divide-border-subtle border-y border-border-subtle">
                {reminders.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between text-sm gap-3">
                    <span className={r.status === 'paused' ? 'text-text-muted line-through' : 'text-text-primary'}>
                      {r.title}{' '}
                      <strong className="font-mono text-xs text-accent-gold ml-2">
                        {r.time_of_day}
                      </strong>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleReminderStatus(r)}
                        aria-label={r.status === 'active' ? 'Pause reminder' : 'Resume reminder'}
                        className="text-text-muted hover:text-accent-gold p-1"
                      >
                        {r.status === 'active' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReminderId(r.id)}
                        aria-label="Cancel reminder"
                        className="text-text-muted hover:text-accent-primary p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 04 — Offline Browser Storage */}
        <section className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
          <div className="lg:col-span-4 space-y-1.5">
            <span className="font-mono text-[11px] text-accent-gold">04</span>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-text-primary">
              Offline Storage
            </h2>
            <p className="text-xs text-text-secondary font-serif">
              Locally cached scriptures and Japamala records.
            </p>
          </div>
          <div className="lg:col-span-8 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-text-secondary font-mono tabular-nums">
              {(storage.usedBytes / 1024).toFixed(1)} KB used
              {storage.quotaBytes ? ` / ${(storage.quotaBytes / (1024 * 1024)).toFixed(0)} MB` : ''}
            </p>
            <button
              type="button"
              onClick={clearOffline}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-accent-primary border-b border-border-strong pb-0.5"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear Local Cache
            </button>
          </div>
        </section>

        {/* 05 — Privacy & Data Rights */}
        <section className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
          <div className="lg:col-span-4 space-y-1.5">
            <span className="font-mono text-[11px] text-accent-gold">05</span>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-text-primary">
              Privacy &amp; Data Rights
            </h2>
            <p className="text-xs text-text-secondary font-serif">
              India DPDP Act 2023 • Read our{' '}
              <Link href="/privacy" className="text-accent-primary underline">
                Privacy Notice
              </Link>{' '}
              and{' '}
              <Link href="/terms" className="text-accent-primary underline">
                Terms
              </Link>
              .
            </p>
          </div>
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap gap-4 items-center">
              <button
                type="button"
                onClick={handleExportData}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-strong text-xs hover:border-accent-gold transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> Download Personal Data (JSON)
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteForm((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete My Account &amp; Data
              </button>
            </div>
            {showDeleteForm && (
              <form
                onSubmit={handleDeleteAccount}
                className="space-y-3 max-w-md border-l-2 border-red-600 pl-4 py-2"
              >
                <p className="text-xs text-text-secondary">
                  This permanently erases your account, routines, bookmarks, Nitya library, Sankalpas, Japamala history, and AI conversations.
                </p>
                {user?.authProvider !== 'google' && (
                  <input
                    type="password"
                    required
                    placeholder="Confirm your current password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    className="w-full py-2 bg-transparent border-b border-border-strong text-sm focus:outline-none"
                  />
                )}
                <input
                  type="text"
                  required
                  placeholder="Type DELETE MY ACCOUNT"
                  value={deletePhrase}
                  onChange={(e) => setDeletePhrase(e.target.value)}
                  className="w-full py-2 bg-transparent border-b border-border-strong text-sm focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full bg-red-700 text-white text-xs font-medium hover:bg-red-800"
                >
                  Permanently Delete Account
                </button>
              </form>
            )}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(confirmReminderId)}
        title="Cancel this reminder?"
        description={dict.crud.confirmDelete}
        confirmLabel={dict.common.delete}
        onCancel={() => setConfirmReminderId(null)}
        onConfirm={() => confirmReminderId && void deleteReminder(confirmReminderId)}
      />
    </div>
  );
}
