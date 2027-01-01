import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { createMemoryDb, getDb, setDbForTests } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { hashPassword, newId } from '@/lib/security/password';
import { executeMcpTool } from '@/lib/mcp/host';
import type { ActorContext } from '@/lib/mcp/types';
import {
  assertAllowlistedExternalUrl,
  fetchExternalScriptureContent,
  isAllowlistedExternalUrl,
  searchExternalScriptureSources,
} from '@/lib/scriptures/external-discovery';
import {
  listNityaEntries,
  removeNityaEntry,
  reorderNityaEntries,
  saveNityaEntry,
} from '@/lib/nitya/entries';
import { runCompanionTurn } from '@/lib/ai/orchestrator';

describe('AI Companion Discovery, AI-Composed Creation & Structured Personal Nitya', () => {
  let userAId: string;
  let userBId: string;
  let actorA: ActorContext;
  let actorB: ActorContext;
  let memDb: Awaited<ReturnType<typeof createMemoryDb>> | undefined;

  beforeAll(async () => {
    process.env.AI_PROVIDER = 'none';
    const mem = await createMemoryDb();
    memDb = mem;
    setDbForTests(mem);
    await runMigrations(mem, false);

    const db = getDb();
    userAId = newId();
    userBId = newId();
    const pwHash = await hashPassword('TestPass@12345');

    await db.query(
      `INSERT INTO users (id, email, password_hash, email_verified, status) VALUES ($1,$2,$3,TRUE,'active')`,
      [userAId, 'devotee.a@example.com', pwHash]
    );
    await db.query(
      `INSERT INTO users (id, email, password_hash, email_verified, status) VALUES ($1,$2,$3,TRUE,'active')`,
      [userBId, 'devotee.b@example.com', pwHash]
    );

    // Seed verified Hanuman Chalisa with a verse, transliteration & translation
    const scId = newId();
    const vId = newId();
    await db.query(
      `INSERT INTO scriptures (id, slug, title, category, deity, original_language, publication_status, verification_status, copyright_info)
       VALUES ($1, 'hanuman-chalisa', 'Hanuman Chalisa', 'chalisa', 'Hanuman', 'Awadhi', 'published', 'verified', 'Public Domain Traditional Text')`,
      [scId]
    );
    await db.query(
      `INSERT INTO scripture_verses (id, scripture_id, verse_number, original_text, provenance)
       VALUES ($1, $2, 1, 'श्रीगुरु चरन सरोज रज निज मनु मुकुरु सुधारि। बरनउँ रघुबर बिमल जसु जो दायकु फल चारि॥', 'traditional_verified')`,
      [vId, scId]
    );
    await db.query(
      `INSERT INTO transliterations (id, verse_id, script_code, transliterated_text, standard, is_verified)
       VALUES ($1, $2, 'iast', 'Śrīguru carana saroja raja nija manu mukuru sudhāri.', 'IAST', TRUE)`,
      [newId(), vId]
    );
    await db.query(
      `INSERT INTO translations (id, verse_id, language_code, full_meaning, provenance)
       VALUES ($1, $2, 'en', 'Cleansing the mirror of my mind with the dust of the Guru’s lotus feet, I describe the pure glory of Lord Rama.', 'traditional_verified')`,
      [newId(), vId]
    );

    actorA = { actorType: 'user', userId: userAId, correlationId: 'test-corr-a' };
    actorB = { actorType: 'user', userId: userBId, correlationId: 'test-corr-b' };
  });

  afterAll(async () => {
    setDbForTests(undefined);
    await memDb?.close();
  });

  it('Test 1: adds an existing verified prayer (Hanuman Chalisa) with archive provenance', async () => {
    const res = await executeMcpTool({
      toolName: 'save_nitya_entry',
      arguments: {
        scriptureSlug: 'hanuman-chalisa',
        contentOrigin: 'archive',
        contentType: 'prayer',
        collectionName: 'pratah',
      },
      actor: actorA,
    });

    expect(res.ok).toBe(true);
    const data = res.data as {
      saved: boolean;
      alreadyExists: boolean;
      entry: { title: string; verificationStatus: string; scriptureSlug: string; contentOrigin: string };
    };
    expect(data.saved).toBe(true);
    expect(data.alreadyExists).toBe(false);
    expect(data.entry.scriptureSlug).toBe('hanuman-chalisa');
    expect(data.entry.verificationStatus).toBe('verified_scripture');
    expect(data.entry.contentOrigin).toBe('archive');

    const stored = await listNityaEntries(userAId);
    const hc = stored.find((e) => e.scripture_slug === 'hanuman-chalisa');
    expect(hc).toBeDefined();
    expect(hc?.original_text?.length).toBeGreaterThan(20);
    expect(hc?.is_user_created).toBe(false);
  });

  it('Test 2: recognizes Durga Saptashati / Devi Mahatmya / Chandi Path and discovers grounded external sources', async () => {
    const mockFetch: typeof fetch = async (url) => {
      const u = String(url);
      if (u.includes('sa.wikisource.org')) {
        return new Response(
          JSON.stringify({
            query: {
              search: [
                {
                  title: 'देवीमाहात्म्यम्',
                  snippet: 'मार्कण्डेयपुराणे श्रीदेवीमाहात्म्यम् त्रयोदशाध्यायात्मकम्',
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('hi.wikisource.org')) {
        return new Response(
          JSON.stringify({
            query: {
              search: [{ title: 'दुर्गा सप्तशती', snippet: 'श्री दुर्गा सप्तशती पाठ' }],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          query: {
            search: [{ title: 'Devi Mahatmya', snippet: 'The Devi Mahatmya of Markandeya Purana' }],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const discovery = await searchExternalScriptureSources({
      query: 'Chandi Path',
      fetchImpl: mockFetch,
    });

    expect(discovery.canonicalTitle).toContain('Durga Saptashati');
    expect(discovery.alternateNames).toContain('Devi Mahatmya');
    expect(discovery.alternateNames).toContain('Chandi Path');
    expect(discovery.expectedChapters).toBe(13);
    expect(discovery.traditionalVerseCount).toBe(700);
    expect(discovery.chaptersCatalog).toHaveLength(13);
    expect(discovery.sources.length).toBeGreaterThanOrEqual(3);
    expect(discovery.untrustedExternalData).toBe(true);
  });

  it('Test 3: enforces strict SSRF allowlist on external scripture URLs', async () => {
    expect(isAllowlistedExternalUrl('https://sa.wikisource.org/wiki/Devi')).toBe(true);
    expect(isAllowlistedExternalUrl('https://en.wikisource.org/wiki/Devi_Mahatmya')).toBe(true);
    expect(isAllowlistedExternalUrl('http://sa.wikisource.org/wiki/Devi')).toBe(false);
    expect(isAllowlistedExternalUrl('http://127.0.0.1:3000/api/health')).toBe(false);
    expect(isAllowlistedExternalUrl('https://evil.example.com/fake-scripture')).toBe(false);
    expect(isAllowlistedExternalUrl('https://user:pass@sa.wikisource.org/wiki/Test')).toBe(false);
    expect(() => assertAllowlistedExternalUrl('https://169.254.169.254/latest/meta-data')).toThrow();

    await expect(
      fetchExternalScriptureContent({ sourceUrl: 'https://evil.example.com/durga' })
    ).rejects.toThrow(/allowlist/i);
  });

  it('Test 4: enforces ai_composed provenance even when caller tries to spoof verified_scripture', async () => {
    const res = await saveNityaEntry(userAId, {
      title: 'Original Prayer to Maa Durga',
      contentType: 'stuti',
      contentOrigin: 'ai_composed',
      verificationStatus: 'verified_scripture', // attempted spoofing!
      originalText: 'O Maa Durga, embodiment of courage and compassion, illuminate our path with dharma.',
      meaning: 'An original devotional prayer requesting inner strength and calm.',
      languageCode: 'en',
      collectionName: 'navratri',
    });

    expect(res.saved).toBe(true);
    expect(res.entry?.verification_status).toBe('ai_composed');
    expect(res.entry?.is_user_created).toBe(true);
    expect(res.entry?.source_name).toContain('AI Spiritual Companion');
    expect(res.entry?.attribution).toContain('Not a canonical');

    // Reject external_source without allowlisted URL
    const badExt = await saveNityaEntry(userAId, {
      title: 'Untrusted External Text',
      contentOrigin: 'external_source',
      sourceName: 'Unknown Blog',
      sourceUrl: 'https://untrusted-blog.example.com/text',
      originalText: 'Sample text',
    });
    expect(badExt.saved).toBe(false);
    expect(badExt.error).toMatch(/allowlisted/i);
  });

  it('Test 5: fetches and stores complete 13-chapter Durga Saptashati structure with attribution', async () => {
    const chapterTitles = Array.from({ length: 13 }, (_, i) => `देवीमाहात्म्यम्/अध्यायः_${i + 1}`);
    const mockFetch: typeof fetch = async (url) => {
      const u = decodeURIComponent(String(url));
      if (u.includes('अध्यायः_')) {
        const match = u.match(/अध्यायः_(\d+)/);
        const num = match ? Number(match[1]) : 1;
        return new Response(
          JSON.stringify({
            parse: {
              title: `देवीमाहात्म्यम्/अध्यायः_${num}`,
              text: { '*': `<p>ॐ नमश्चण्डिकायै। अध्यायः ${num} मार्कण्डेय उवाच — sample verified chapter content for testing length.</p>` },
              links: [],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          parse: {
            title: 'देवीमाहात्म्यम्',
            text: { '*': '<p>श्रीदुर्गासप्तशती (देवीमाहात्म्यम्) — 13 Chapters from Markandeya Purana.</p>' },
            links: chapterTitles.map((t) => ({ ns: 0, '*': t, exists: '' })),
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const fetched = await fetchExternalScriptureContent({
      sourceUrl: 'https://sa.wikisource.org/wiki/%E0%A4%A6%E0%A5%87%E0%A4%B5%E0%A5%80%E0%A4%AE%E0%A4%BE%E0%A4%B9%E0%A4%BE%E0%A4%A4%E0%A5%8D%E0%A4%AE%E0%A5%8D%E0%A4%AF%E0%A4%AE%E0%A5%8D',
      includeAllChapters: true,
      fetchImpl: mockFetch,
    });

    expect(fetched.totalChaptersFetched).toBe(13);
    expect(fetched.isCompleteEdition).toBe(true);
    expect(fetched.verificationStatus).toBe('external_attributed');

    const saved = await saveNityaEntry(userAId, {
      title: fetched.title,
      contentOrigin: 'external_source',
      contentType: 'scripture',
      sourceName: fetched.sourceName,
      sourceUrl: fetched.sourceUrl,
      attribution: fetched.attribution,
      chapterOrSection: 'Complete (13 Chapters)',
      languageCode: 'sa',
      chapters: fetched.chapters,
      originalText: fetched.originalText,
    });

    expect(saved.saved).toBe(true);
    expect(saved.entry?.verification_status).toBe('external_attributed');
    expect(saved.entry?.chapters_json).toHaveLength(13);
  });

  it('Test 6: prevents duplicate entries when adding Hanuman Chalisa again', async () => {
    const before = (await listNityaEntries(userAId)).filter((e) => e.scripture_slug === 'hanuman-chalisa');
    expect(before).toHaveLength(1);

    const dup = await executeMcpTool({
      toolName: 'save_nitya_entry',
      arguments: {
        scriptureSlug: 'hanuman-chalisa',
        contentOrigin: 'archive',
      },
      actor: actorA,
    });
    expect(dup.ok).toBe(true);
    const data = dup.data as { saved: boolean; alreadyExists: boolean };
    expect(data.saved).toBe(false);
    expect(data.alreadyExists).toBe(true);

    const after = (await listNityaEntries(userAId)).filter((e) => e.scripture_slug === 'hanuman-chalisa');
    expect(after).toHaveLength(1);
  });

  it('Test 7: never falsely confirms saved when backend lookup/save fails', async () => {
    const res = await executeMcpTool({
      toolName: 'save_nitya_entry',
      arguments: {
        scriptureSlug: 'non-existent-missing-scripture-xyz',
        contentOrigin: 'archive',
      },
      actor: actorA,
    });

    expect(res.ok).toBe(true);
    const data = res.data as { saved: boolean; error?: string };
    expect(data.saved).toBe(false);
    expect(data.error).toBeDefined();

    // Ensure orchestrator never leaks raw MCP JSON even in fallback mode
    const turn = await runCompanionTurn({
      message: 'Find non-existent-missing-scripture-xyz',
      language: 'en',
      actor: actorA,
    });
    expect(turn.content).not.toContain('MCP Tool');
    expect(turn.content).not.toContain('save_nitya_entry');
    expect(turn.references.find((r) => r.href === '/nitya')).toBeUndefined();
  });

  it('Test 8: strictly isolates Personal Nitya entries between User A and User B', async () => {
    const aEntries = await listNityaEntries(userAId);
    expect(aEntries.length).toBeGreaterThanOrEqual(2);
    const targetId = aEntries[0]!.id;

    // User B cannot see User A's entries
    const bEntries = await listNityaEntries(userBId);
    expect(bEntries).toHaveLength(0);

    // User B cannot delete User A's entry
    const delAttempt = await removeNityaEntry(userBId, { entryId: targetId });
    expect(delAttempt.removed).toBe(false);

    // User B cannot reorder User A's entries
    const reorderAttempt = await reorderNityaEntries(userBId, aEntries.map((e) => e.id).reverse());
    expect(reorderAttempt.updated).toBe(false);

    // Verify User A's entry is still intact
    const stillThere = await listNityaEntries(userAId);
    expect(stillThere.some((e) => e.id === targetId)).toBe(true);

    // User A can reorder their own entries cleanly
    const reordered = await reorderNityaEntries(userAId, [stillThere[1]!.id, stillThere[0]!.id]);
    expect(reordered.updated).toBe(true);
    expect(reordered.count).toBe(2);
  });
});
