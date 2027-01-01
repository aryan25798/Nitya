'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_COOKIE,
  getDictionary,
  isAppLanguage,
  translate,
  type AppLanguage,
  type TranslationDictionary,
} from '@/lib/i18n';

interface LanguageContextValue {
  language: AppLanguage;
  aiLanguage: AppLanguage;
  translationLanguage: AppLanguage;
  saving: boolean;
  dict: TranslationDictionary;
  t: (key: string, vars?: Record<string, string | number>) => string;
  setLanguage: (lang: AppLanguage, options?: { syncCloud?: boolean; syncAll?: boolean }) => Promise<void>;
  setPreferences: (prefs: {
    preferredLanguage?: AppLanguage;
    aiLanguage?: AppLanguage;
    translationLanguage?: AppLanguage;
    syncAllLanguages?: boolean;
  }) => Promise<boolean>;
  hydrateFromUser: (prefs: {
    preferredLanguage?: AppLanguage;
    aiLanguage?: AppLanguage;
    translationLanguage?: AppLanguage;
  }) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function writeClientLanguageState(lang: AppLanguage) {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('lang', lang === 'hinglish' ? 'en-IN' : lang);
    document.documentElement.setAttribute('data-lang', lang);
    document.cookie = `${LANGUAGE_COOKIE}=${encodeURIComponent(lang)}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }
  try {
    localStorage.setItem('nd_lang', lang);
  } catch {
    // ignore storage errors
  }
}

export function LanguageProvider({
  initialLanguage = DEFAULT_LANGUAGE,
  children,
}: {
  initialLanguage?: AppLanguage;
  children: React.ReactNode;
}) {
  const [language, setLanguageState] = useState<AppLanguage>(initialLanguage);
  const [aiLanguage, setAiLanguageState] = useState<AppLanguage>(initialLanguage);
  const [translationLanguage, setTranslationLanguageState] = useState<AppLanguage>(initialLanguage);
  const [saving, setSaving] = useState(false);

  // Reflect language attribute on <html> cleanly on mount and change
  useEffect(() => {
    writeClientLanguageState(language);
  }, [language]);

  const hydrateFromUser = useCallback(
    (prefs: {
      preferredLanguage?: AppLanguage;
      aiLanguage?: AppLanguage;
      translationLanguage?: AppLanguage;
    }) => {
      if (prefs.preferredLanguage && isAppLanguage(prefs.preferredLanguage)) {
        setLanguageState(prefs.preferredLanguage);
        writeClientLanguageState(prefs.preferredLanguage);
      }
      if (prefs.aiLanguage && isAppLanguage(prefs.aiLanguage)) {
        setAiLanguageState(prefs.aiLanguage);
      } else if (prefs.preferredLanguage && isAppLanguage(prefs.preferredLanguage)) {
        setAiLanguageState(prefs.preferredLanguage);
      }
      if (prefs.translationLanguage && isAppLanguage(prefs.translationLanguage)) {
        setTranslationLanguageState(prefs.translationLanguage);
      } else if (prefs.preferredLanguage && isAppLanguage(prefs.preferredLanguage)) {
        setTranslationLanguageState(prefs.preferredLanguage);
      }
    },
    []
  );

  const setPreferences = useCallback(
    async (prefs: {
      preferredLanguage?: AppLanguage;
      aiLanguage?: AppLanguage;
      translationLanguage?: AppLanguage;
      syncAllLanguages?: boolean;
    }): Promise<boolean> => {
      const nextUi = prefs.preferredLanguage ?? language;
      const nextAi = prefs.syncAllLanguages && prefs.preferredLanguage ? prefs.preferredLanguage : prefs.aiLanguage ?? aiLanguage;
      const nextTrans =
        prefs.syncAllLanguages && prefs.preferredLanguage
          ? prefs.preferredLanguage
          : prefs.translationLanguage ?? translationLanguage;

      setLanguageState(nextUi);
      setAiLanguageState(nextAi);
      setTranslationLanguageState(nextTrans);
      writeClientLanguageState(nextUi);

      setSaving(true);
      try {
        const res = await fetch('/api/user/preferences', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            preferredLanguage: nextUi,
            aiLanguage: nextAi,
            translationLanguage: nextTrans,
            syncAllLanguages: prefs.syncAllLanguages ?? false,
          }),
        });
        return res.ok;
      } catch {
        return false;
      } finally {
        setSaving(false);
      }
    },
    [language, aiLanguage, translationLanguage]
  );

  const setLanguage = useCallback(
    async (lang: AppLanguage, options?: { syncCloud?: boolean; syncAll?: boolean }) => {
      setLanguageState(lang);
      if (options?.syncAll !== false) {
        setAiLanguageState(lang);
        setTranslationLanguageState(lang);
      }
      writeClientLanguageState(lang);

      if (options?.syncCloud === false) return;
      setSaving(true);
      try {
        await fetch('/api/user/preferences', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            preferredLanguage: lang,
            syncAllLanguages: options?.syncAll !== false,
          }),
        });
      } catch {
        // Offline or unauthenticated (e.g. /login) — cookie/localStorage still persisted
      } finally {
        setSaving(false);
      }
    },
    []
  );

  const dict = useMemo(() => getDictionary(language), [language]);
  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => translate(language, key, vars),
    [language]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      aiLanguage,
      translationLanguage,
      saving,
      dict,
      t,
      setLanguage,
      setPreferences,
      hydrateFromUser,
    }),
    [language, aiLanguage, translationLanguage, saving, dict, t, setLanguage, setPreferences, hydrateFromUser]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
