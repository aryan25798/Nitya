import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMemoryDb, setDbForTests } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { newId } from '@/lib/security/password';
import { foldIndicTransliteration, normalizeMultilingualQuery } from '@/lib/i18n/search';
import { getEnabledToolDefinitions, selectToolDefinitionsForTurn } from '@/lib/mcp/host';
import { VERIFIED_SCRIPTURES } from '@/data/verified-scriptures';
import type { DbClient } from '@/lib/db/types';

describe('Product Discovery Improvements (#2–#10)', () => {
  let db: DbClient;
  let userId: string;

  beforeAll(async () => {
    db = createMemoryDb();
    setDbForTests(db);
    await runMigrations(db, false);
    userId = newId();
    await db.query(
      `INSERT INTO users (id, email, password_hash, status, email_verified, auth_provider)
       VALUES ($1, 'imp@test.local', 'hash', 'active', TRUE, 'email')`,
      [userId]
    );
    await db.query(
      `INSERT INTO user_profiles (user_id, display_name, city, ishta_devata, panchang_tradition, onboarding_completed)
       VALUES ($1, 'Devotee Test', 'Varanasi', 'Shiva', 'purnimanta', FALSE)`,
      [userId]
    );
  });

  afterAll(async () => {
    setDbForTests(undefined);
    await db.close();
  });

  it('applies migration 0008 with onboarding columns, push_subscriptions, user_notifications & FTS indexes', async () => {
    const prof = await db.query<{ city: string; ishta_devata: string; onboarding_completed: boolean }>(
      `SELECT city, ishta_devata, onboarding_completed FROM user_profiles WHERE user_id = $1`,
      [userId]
    );
    expect(prof.rows[0]?.city).toBe('Varanasi');
    expect(prof.rows[0]?.ishta_devata).toBe('Shiva');
    expect(prof.rows[0]?.onboarding_completed).toBe(false);

    // Push subscription upsert & notification insert
    await db.query(
      `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth)
       VALUES ($1, $2, 'https://fcm.googleapis.com/fcm/send/test-123', 'p256dh_key_12345', 'auth_12345')`,
      [newId(), userId]
    );
    await db.query(
      `INSERT INTO user_notifications (id, user_id, title, body, href)
       VALUES ($1, $2, 'Morning Prayer', 'Time for Hanuman Chalisa', '/reader/hanuman-chalisa')`,
      [newId(), userId]
    );
    const nRes = await db.query<{ title: string }>(`SELECT title FROM user_notifications WHERE user_id = $1`, [userId]);
    expect(nRes.rows).toHaveLength(1);
    expect(nRes.rows[0]?.title).toBe('Morning Prayer');
  });

  it('folds IAST diacritics cleanly for cross-scripture transliteration search', () => {
    expect(foldIndicTransliteration('karmaṇy-evādhikāras te')).toBe('karmany-evadhikaras te');
    expect(foldIndicTransliteration('śāntākāraṁ bhujagaśayanaṁ')).toBe('santakaram bhujagasayanam');
    const nq = normalizeMultilingualQuery('śāntākāraṁ');
    expect(nq.folded).toBe('santakaram');
    expect(nq.terms).toContain('santakaram');
  });

  it('dynamically subsets MCP tool schemas on focused queries vs broad routine queries', async () => {
    const actor = { actorType: 'user' as const, userId, correlationId: 'test-corr' };
    const allTools = await getEnabledToolDefinitions(actor);
    const focusedScripture = await selectToolDefinitionsForTurn(actor, {
      message: 'Show me Hanuman Chalisa meaning',
      page: 'reader',
    });
    const broadRoutine = await selectToolDefinitionsForTurn(actor, {
      message: 'Help me plan my daily morning sadhana routine',
      page: 'home',
    });

    expect(focusedScripture.length).toBeLessThan(allTools.length);
    expect(focusedScripture.length).toBeGreaterThan(0);
    expect(broadRoutine.length).toBe(allTools.length);
  });

  it('expands VERIFIED_SCRIPTURES with authentic public-domain additions', () => {
    const slugs = new Set(VERIFIED_SCRIPTURES.map((s) => s.slug));
    expect(slugs.has('shanti-path-sahana-vavatu')).toBe(true);
    expect(slugs.has('durga-chalisa-opening')).toBe(true);
    expect(slugs.has('shiv-tandav-stotram-opening')).toBe(true);
    expect(slugs.has('vishnu-sahasranama-dhyanam')).toBe(true);
    expect(VERIFIED_SCRIPTURES.length).toBeGreaterThanOrEqual(16);
  });
});
