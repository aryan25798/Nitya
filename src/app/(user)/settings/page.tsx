'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CalendarPlus, CheckCircle2, Database, Download, Globe, LogOut, Shield, Trash2, User } from 'lucide-react';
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
      const rem = await fetch('/api/reminders', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : { items: [] })).catch(() => ({ items: [] }));
      setReminders(rem.items ?? []);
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
    void refresh();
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
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-[0.2em] text-accent-sandalwood">{dict.settings.eyebrow}</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold">{dict.settings.title}</h1>
      </div>

      {message && (
        <div role="status" className="rounded-xl border border-accent-gold/50 bg-bg-surface px-4 py-3 text-xs">
          {message}
        </div>
      )}

      {/* Language & Script Preferences */}
      <section className="rounded-2xl border border-border-subtle bg-bg-elevated p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
            <Globe className="w-5 h-5 text-accent-gold" /> {dict.settings.languageTitle}
          </h2>
          <p className="text-xs text-text-secondary">{dict.settings.languageSubtitle}</p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-text-secondary">{dict.settings.uiLanguageLabel}</p>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border-subtle/70">
          <label className="space-y-1.5 text-xs">
            <span className="font-medium text-text-secondary block">{dict.settings.aiLanguageLabel}</span>
            <select
              value={aiLanguage}
              onChange={async (e) => {
                const ok = await setPreferences({ aiLanguage: e.target.value as AppLanguage });
                setMessage(ok ? dict.settings.languageSaved : dict.errors.network);
              }}
              className="w-full h-10 px-3 rounded-lg border border-border-subtle bg-bg-surface text-sm text-text-primary"
            >
              {SUPPORTED_LANGUAGES.map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_META[code].displayLabel}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-medium text-text-secondary block">{dict.settings.translationLanguageLabel}</span>
            <select
              value={translationLanguage}
              onChange={async (e) => {
                const ok = await setPreferences({ translationLanguage: e.target.value as AppLanguage });
                setMessage(ok ? dict.settings.languageSaved : dict.errors.network);
              }}
              className="w-full h-10 px-3 rounded-lg border border-border-subtle bg-bg-surface text-sm text-text-primary"
            >
              {SUPPORTED_LANGUAGES.map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_META[code].displayLabel}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="rounded-xl border border-border-subtle bg-bg-surface px-4 py-3 text-xs space-y-1">
          <span className="text-[10px] uppercase tracking-wider text-text-muted block">
            {dict.settings.reminderPreviewLabel}
          </span>
          <p className="text-text-primary font-medium">{getLocalizedReminderMessage(remTitle, remTime, language)}</p>
        </div>
      </section>

      {/* Verified Account Section */}
      <section className="rounded-2xl border border-border-subtle bg-bg-elevated p-6 space-y-4">
        <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
          <User className="w-5 h-5 text-accent-primary" /> Devotee Account
        </h2>
        {user ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-medium text-text-primary">{user.displayName}</p>
              <p className="text-xs text-text-muted">{user.email}</p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-700/10 border border-emerald-700/25 text-emerald-800 text-[11px] font-medium">
                  <CheckCircle2 className="w-3 h-3" /> Verified Email
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-bg-surface border border-border-subtle text-text-secondary text-[11px] capitalize">
                  {user.authProvider === 'google' ? 'Google Sign-In' : 'Email & Password'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-subtle bg-bg-surface text-xs hover:border-accent-primary transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        ) : (
          <p className="text-xs text-text-muted">Loading your verified profile…</p>
        )}
      </section>

      {/* Reminders */}
      <section className="rounded-2xl border border-border-subtle bg-bg-elevated p-6 space-y-4">
        <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
          <Bell className="w-5 h-5 text-accent-gold" /> Daily Prayer Reminders
        </h2>
        <form onSubmit={addReminder} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={remTitle}
            onChange={(e) => setRemTitle(e.target.value)}
            aria-label="Reminder title"
            className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-sm"
          />
          <input
            type="time"
            value={remTime}
            onChange={(e) => setRemTime(e.target.value)}
            aria-label="Reminder time"
            className="px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-sm"
          />
          <button type="submit" className="px-4 py-2 rounded-lg bg-accent-primary text-parchment text-sm font-medium">
            Save
          </button>
          <button
            type="button"
            onClick={() => downloadIcsFile('nityadham-daily-prayer.ics', buildDailyPrayerIcs({ title: remTitle, timeOfDay: remTime }))}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border-subtle bg-bg-surface text-xs hover:border-accent-gold"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-accent-primary" /> Export .ics
          </button>
        </form>
        {reminders.length > 0 && (
          <div className="space-y-2">
            {reminders.map((r) => (
              <div key={r.id} className="flex items-center justify-between p-3 rounded-lg bg-bg-surface border border-border-subtle text-sm">
                <span>
                  {r.title} • <strong>{r.time_of_day}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => deleteReminder(r.id)}
                  aria-label="Cancel reminder"
                  className="text-text-muted hover:text-accent-primary"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Offline Storage */}
      <section className="rounded-2xl border border-border-subtle bg-bg-elevated p-6 space-y-3">
        <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
          <Database className="w-5 h-5 text-accent-sandalwood" /> Local Browser Storage
        </h2>
        <p className="text-xs text-text-secondary">
          Estimated browser usage: {(storage.usedBytes / 1024).toFixed(1)} KB
          {storage.quotaBytes ? ` of ${(storage.quotaBytes / (1024 * 1024)).toFixed(0)} MB` : ''}.
        </p>
        <button
          type="button"
          onClick={clearOffline}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-subtle bg-bg-surface text-xs hover:border-accent-primary"
        >
          <Trash2 className="w-3.5 h-3.5" /> Clear Local Cache
        </button>
      </section>

      {/* Privacy & Data Principal Rights (India DPDP Act 2023) */}
      <section className="rounded-2xl border border-border-subtle bg-bg-elevated p-6 space-y-4">
        <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
          <Shield className="w-5 h-5 text-accent-primary" /> Privacy &amp; Data Rights (DPDP Act 2023)
        </h2>
        <p className="text-xs text-text-secondary">
          Review how NityaDham protects your data in our{' '}
          <Link href="/privacy" className="text-accent-primary underline">Privacy Notice</Link> and{' '}
          <Link href="/terms" className="text-accent-primary underline">Terms of Service</Link>.
        </p>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportData}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-subtle bg-bg-surface text-xs hover:border-accent-primary"
            >
              <Download className="w-3.5 h-3.5" /> Download My Personal Data (JSON)
            </button>
            <button
              type="button"
              onClick={() => setShowDeleteForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-red-400/50 text-red-700 bg-bg-surface text-xs hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete My Account &amp; Data
            </button>
          </div>
          {showDeleteForm && (
            <form onSubmit={handleDeleteAccount} className="space-y-3 max-w-md p-4 rounded-xl border border-red-300 bg-bg-surface">
              <p className="text-xs text-text-secondary">
                This permanently erases your account, routines, bookmarks, Japamala history, and AI conversations.
              </p>
              <input
                type="password"
                required
                placeholder="Confirm your current password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-bg-elevated text-sm"
              />
              <input
                type="text"
                required
                placeholder="Type DELETE MY ACCOUNT"
                value={deletePhrase}
                onChange={(e) => setDeletePhrase(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-bg-elevated text-sm"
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
  );
}
