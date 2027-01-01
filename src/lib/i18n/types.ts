export type AppLanguage = 'hi' | 'hinglish' | 'en' | 'sa';

export const SUPPORTED_LANGUAGES: readonly AppLanguage[] = ['hi', 'hinglish', 'en', 'sa'] as const;

export const LANGUAGE_COOKIE = 'nd_lang';
export const DEFAULT_LANGUAGE: AppLanguage = 'en';

export interface LanguageMeta {
  code: AppLanguage;
  nativeLabel: string;
  englishLabel: string;
  displayLabel: string;
  shortLabel: string;
  script: 'Devanagari' | 'Latin';
  locale: string;
  isIndic: boolean;
  description: string;
}

export const LANGUAGE_META: Record<AppLanguage, LanguageMeta> = {
  hi: {
    code: 'hi',
    nativeLabel: 'हिंदी',
    englishLabel: 'Hindi',
    displayLabel: 'हिंदी — Hindi',
    shortLabel: 'हिंदी',
    script: 'Devanagari',
    locale: 'hi-IN',
    isIndic: true,
    description: 'प्राकृतिक और सरल देवनागरी हिंदी',
  },
  hinglish: {
    code: 'hinglish',
    nativeLabel: 'Hinglish',
    englishLabel: 'Hindi + English',
    displayLabel: 'Hinglish — Hindi + English',
    shortLabel: 'Hinglish',
    script: 'Latin',
    locale: 'en-IN',
    isIndic: false,
    description: 'Rozmarra ki aasaan Hindi-English bhasha',
  },
  en: {
    code: 'en',
    nativeLabel: 'English',
    englishLabel: 'English',
    displayLabel: 'English',
    shortLabel: 'EN',
    script: 'Latin',
    locale: 'en-IN',
    isIndic: false,
    description: 'Clear English with authentic Sanskrit terms',
  },
  sa: {
    code: 'sa',
    nativeLabel: 'संस्कृतम्',
    englishLabel: 'Sanskrit',
    displayLabel: 'संस्कृतम् — Sanskrit',
    shortLabel: 'संस्कृतम्',
    script: 'Devanagari',
    locale: 'sa-IN',
    isIndic: true,
    description: 'शुद्धं व्याकरणसम्मतं देवनागरीसंस्कृतम्',
  },
};

export function isAppLanguage(value: unknown): value is AppLanguage {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

export function normalizeLanguage(value: unknown, fallback: AppLanguage = DEFAULT_LANGUAGE): AppLanguage {
  if (isAppLanguage(value)) return value;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (v === 'hindi' || v === 'hi-in') return 'hi';
    if (v === 'sanskrit' || v === 'sa-in' || v === 'san') return 'sa';
    if (v === 'english' || v === 'en-in' || v === 'en-us') return 'en';
    if (v === 'hinglish' || v === 'hi-latn') return 'hinglish';
  }
  return fallback;
}
