import { cookies } from 'next/headers';
import { DEFAULT_LANGUAGE, LANGUAGE_COOKIE, isAppLanguage, type AppLanguage } from './types';

export async function getServerLanguage(userPreferred?: string | null): Promise<AppLanguage> {
  if (isAppLanguage(userPreferred)) return userPreferred;
  try {
    const jar = await cookies();
    const raw = jar.get(LANGUAGE_COOKIE)?.value;
    if (isAppLanguage(raw)) return raw;
  } catch {
    // static rendering fallback
  }
  return DEFAULT_LANGUAGE;
}
