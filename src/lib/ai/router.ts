import { getDb } from '@/lib/db/client';
import { OpenAIProvider } from './providers/openai';
import { GeminiProvider } from './providers/gemini';
import type { AIProvider, AIProviderName } from './types';

export interface ResolvedAIProvider {
  primary: AIProvider | null;
  fallback: AIProvider | null;
  activeName: AIProviderName | 'none';
  fallbackEnabled: boolean;
  openaiModel: string;
  geminiModel: string;
}

export async function getSettingValue<T>(key: string, defaultValue: T): Promise<T> {
  try {
    const db = getDb();
    const res = await db.query<{ value: T }>('SELECT value FROM platform_settings WHERE key = $1 LIMIT 1', [key]);
    if (res.rows[0] !== undefined) return res.rows[0].value;
  } catch {
    // ignore before migration
  }
  return defaultValue;
}

export async function resolveAIProviders(): Promise<ResolvedAIProvider> {
  const dbActive = await getSettingValue<string>('ai.active_provider', '');
  const dbFallback = await getSettingValue<boolean>('ai.fallback_enabled', process.env.AI_FALLBACK_ENABLED === 'true');
  const openaiModel = await getSettingValue<string>('ai.openai_model', process.env.OPENAI_MODEL || 'gpt-4o-mini');
  const geminiModel = await getSettingValue<string>('ai.gemini_model', process.env.GEMINI_MODEL || 'gemini-2.0-flash');

  const openai = new OpenAIProvider({ model: openaiModel });
  const gemini = new GeminiProvider({ model: geminiModel });

  const requested = (process.env.AI_PROVIDER?.trim().toLowerCase() || dbActive || 'none') as AIProviderName | 'none' | '';

  let primary: AIProvider | null = null;
  if (requested === 'openai' && openai.isConfigured()) primary = openai;
  else if (requested === 'gemini' && gemini.isConfigured()) primary = gemini;
  else if (requested === 'none' || requested === '') {
    if (openai.isConfigured()) primary = openai;
    else if (gemini.isConfigured()) primary = gemini;
  }

  let fallback: AIProvider | null = null;
  if (dbFallback && primary) {
    const other = primary.name === 'openai' ? gemini : openai;
    if (other.isConfigured()) fallback = other;
  }

  return {
    primary,
    fallback,
    activeName: primary ? primary.name : 'none',
    fallbackEnabled: Boolean(dbFallback),
    openaiModel,
    geminiModel,
  };
}
