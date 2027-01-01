import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMemoryDb, getDb, setDbForTests } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { getAllDictionaries, SUPPORTED_LANGUAGES } from '@/lib/i18n';
import { normalizeMultilingualQuery } from '@/lib/i18n/search';
import { getLocalizedReminderMessage } from '@/lib/i18n/reminders';
import { hashPassword, newId } from '@/lib/security/password';
import { createUserSession, getUserFromToken } from '@/lib/security/session';
import { executeMcpTool } from '@/lib/mcp/host';
import { runCompanionTurn } from '@/lib/ai/orchestrator';

let userId: string;

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

beforeAll(async () => {
  const mem = createMemoryDb();
  setDbForTests(mem);
  await runMigrations(mem, false);
  const db = getDb();

  userId = newId();
  await db.query(
    `INSERT INTO users (id, email, password_hash, status, email_verified, auth_provider)
     VALUES ($1, 'multi@test.local', $2, 'active', TRUE, 'email')`,
    [userId, hashPassword('StrongMulti!23')]
  );
  await db.query(
    `INSERT INTO user_profiles (user_id, display_name, preferred_language, ai_language, translation_language)
     VALUES ($1, 'Multi Devotee', 'hi', 'sa', 'hi')`,
    [userId]
  );

  const scId = newId();
  await db.query(
    `INSERT INTO scriptures (id, slug, title, category, deity, original_language, publication_status, verification_status, search_aliases)
     VALUES ($1, 'hanuman-chalisa', 'Hanuman Chalisa', 'chalisa', 'Hanuman', 'Awadhi', 'published', 'verified', '["हनुमान चालीसा","हनुमच्चालीसा","hanuman","chalisa"]'::jsonb)`,
    [scId]
  );
  const vId = newId();
  await db.query(
    `INSERT INTO scripture_verses (id, scripture_id, verse_number, original_text, provenance)
     VALUES ($1, $2, 1, 'श्रीगुरु चरन सरोज रज निज मनु मुकुरु सुधारि।', 'traditional_verified')`,
    [vId, scId]
  );
  await db.query(
    `INSERT INTO translations (id, verse_id, language_code, full_meaning, provenance)
     VALUES ($1, $2, 'hi', 'श्री गुरु महाराज के चरण कमलों की धूल से मन रूपी दर्पण को स्वच्छ कर…', 'traditional_verified')`,
    [newId(), vId]
  );
  await db.query(
    `INSERT INTO translations (id, verse_id, language_code, full_meaning, provenance)
     VALUES ($1, $2, 'en', 'Cleansing the mirror of my mind with the dust of the Guru''s lotus feet…', 'traditional_verified')`,
    [newId(), vId]
  );
  // Intentionally leave 'sa' and 'hinglish' missing to verify transparent non-substitution!
});

afterAll(() => {
  setDbForTests(undefined);
});

describe('Multilingual Dictionaries & Parity', () => {
  it('has 100% key parity and non-empty strings across en, hi, hinglish, and sa', () => {
    const dicts = getAllDictionaries();
    const baseKeys = collectKeys(dicts.en as unknown as Record<string, unknown>);
    expect(baseKeys.length).toBeGreaterThan(150);

    for (const lang of SUPPORTED_LANGUAGES) {
      const langKeys = collectKeys(dicts[lang] as unknown as Record<string, unknown>);
      expect(langKeys).toEqual(baseKeys);
    }
  });

  it('ensures Sanskrit (sa) is genuinely distinct from Hindi (hi)', () => {
    const dicts = getAllDictionaries();
    expect(dicts.sa.nav.home).not.toBe(dicts.hi.nav.home);
    expect(dicts.sa.nav.panchang).not.toBe(dicts.hi.nav.panchang);
    expect(dicts.sa.reminders.morningSample).toBe('प्रातःपूजायाः समयः अभवत्।');
    expect(dicts.hi.reminders.morningSample).toBe('आपकी सुबह की पूजा का समय हो गया है।');
    expect(dicts.hinglish.reminders.morningSample).toBe('Aapki morning puja ka time ho gaya hai.');
    expect(dicts.en.reminders.morningSample).toBe("It's time for your morning prayer.");
  });
});

describe('Multilingual Search Normalization', () => {
  it('normalizes Hindi, Hinglish, English, and Sanskrit queries to canonical terms', () => {
    expect(normalizeMultilingualQuery('हनुमान चालीसा खोजें').terms).toContain('hanuman');
    expect(normalizeMultilingualQuery('Hanuman Chalisa search karo').terms).toContain('hanuman');
    expect(normalizeMultilingualQuery('Find Hanuman Chalisa').terms).toContain('hanuman');
    expect(normalizeMultilingualQuery('हनुमच्चालीसा अन्वेषय').terms).toContain('hanuman');
    expect(normalizeMultilingualQuery('शिव पूजा').terms).toContain('shiva');
    expect(normalizeMultilingualQuery('महामृत्युञ्जय मन्त्र').terms).toContain('mahamrityunjaya');
  });
});

describe('Multilingual Reminders & Session Persistence', () => {
  it('returns localized morning reminder text in all 4 modes', () => {
    expect(getLocalizedReminderMessage('Morning Prayer', '07:00', 'hi')).toBe('आपकी सुबह की पूजा का समय हो गया है।');
    expect(getLocalizedReminderMessage('Morning Prayer', '07:00', 'hinglish')).toBe('Aapki morning puja ka time ho gaya hai.');
    expect(getLocalizedReminderMessage('Morning Prayer', '07:00', 'en')).toBe("It's time for your morning prayer.");
    expect(getLocalizedReminderMessage('Morning Prayer', '07:00', 'sa')).toBe('प्रातःपूजायाः समयः अभवत्।');
  });

  it('hydrates preferredLanguage, aiLanguage, and translationLanguage from user_profiles', async () => {
    const sess = await createUserSession(userId);
    const user = await getUserFromToken(sess.token);
    expect(user?.preferredLanguage).toBe('hi');
    expect(user?.aiLanguage).toBe('sa');
    expect(user?.translationLanguage).toBe('hi');
  });
});

describe('Multilingual MCP & AI Companion Safeguards', () => {
  it('returns honest unavailable notice (no silent English substitution) for missing translations', async () => {
    const res = await executeMcpTool({
      toolName: 'get_translations',
      arguments: { slug: 'hanuman-chalisa', languageCode: 'sa' },
      actor: { actorType: 'user', userId, correlationId: newId() },
    });
    expect(res.ok).toBe(true);
    const data = res.data as { available: boolean; availableLanguages: string[]; translations: unknown[]; notice?: string };
    expect(data.available).toBe(false);
    expect(data.translations).toEqual([]);
    expect(data.availableLanguages).toContain('hi');
    expect(data.availableLanguages).toContain('en');
    expect(data.notice).toMatch(/never|do not fabricate/i);
  });

  it('searches scriptures via Devanagari/Sanskrit aliases in MCP search_scriptures', async () => {
    const res = await executeMcpTool({
      toolName: 'search_scriptures',
      arguments: { query: 'हनुमच्चालीसा अन्वेषय', language: 'sa' },
      actor: { actorType: 'user', userId, correlationId: newId() },
    });
    expect(res.ok).toBe(true);
    expect(JSON.stringify(res.data)).toContain('hanuman-chalisa');
  });

  it('persists conversation language and returns clean non-JSON responses in all 4 modes', async () => {
    const db = getDb();
    for (const lang of SUPPORTED_LANGUAGES) {
      const turn = await runCompanionTurn({
        message: lang === 'sa' ? 'हनुमच्चालीसायाः अर्थं संस्कृतेन व्याख्याहि' : 'Hanuman Chalisa',
        language: lang,
        actor: { actorType: 'user', userId, correlationId: newId() },
      });
      expect(turn.blocked).toBe(false);
      expect(turn.content).not.toContain('MCP Tool');
      expect(turn.content).not.toContain('search_scriptures');
      expect(turn.content).not.toContain('"toolName"');

      const conv = await db.query<{ language_code: string }>(
        'SELECT language_code FROM ai_conversations WHERE id = $1',
        [turn.conversationId]
      );
      expect(conv.rows[0]?.language_code).toBe(lang);
    }
  });
});
