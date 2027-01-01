import { en, type TranslationDictionary } from './dictionaries/en';
import { hi } from './dictionaries/hi';
import { hinglish } from './dictionaries/hinglish';
import { sa } from './dictionaries/sa';
import { DEFAULT_LANGUAGE, LANGUAGE_META, normalizeLanguage, type AppLanguage } from './types';

export * from './types';
export type { TranslationDictionary };

const DICTIONARIES: Record<AppLanguage, TranslationDictionary> = {
  en,
  hi,
  hinglish,
  sa,
};

export function getDictionary(language?: string | null): TranslationDictionary {
  const code = normalizeLanguage(language, DEFAULT_LANGUAGE);
  return DICTIONARIES[code];
}

export function getAllDictionaries(): Record<AppLanguage, TranslationDictionary> {
  return DICTIONARIES;
}

function getByPath(obj: unknown, path: string): string | undefined {
  const parts = path.split('.');
  let cur: unknown = obj;
  for (const part of parts) {
    if (!cur || typeof cur !== 'object' || !(part in (cur as Record<string, unknown>))) {
      return undefined;
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === 'string' ? cur : undefined;
}

export function translate(
  language: AppLanguage,
  key: string,
  vars?: Record<string, string | number>
): string {
  const dict = getDictionary(language);
  const template = getByPath(dict, key) ?? getByPath(en, key) ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`
  );
}

export function formatLocalizedDate(dateInput: string | Date, language: AppLanguage): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return String(dateInput);
  const locale = language === 'sa' ? 'hi-IN' : LANGUAGE_META[language].locale;
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function formatLocalizedTime(hhmm: string, language: AppLanguage): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const d = new Date(2027, 0, 1, h, m);
  const locale = language === 'sa' ? 'hi-IN' : LANGUAGE_META[language].locale;
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return hhmm;
  }
}
