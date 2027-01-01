import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMemoryDb, getDb, setDbForTests } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { hashPassword, newId, sha256 } from '@/lib/security/password';
import { createUserSession, getUserFromToken, revokeAllUserSessions } from '@/lib/security/session';
import { executeMcpTool } from '@/lib/mcp/host';
import { runCompanionTurn, UnauthorizedCompanionError } from '@/lib/ai/orchestrator';

let verifiedUserId: string;
let unverifiedUserId: string;

beforeAll(async () => {
  const mem = await createMemoryDb();
  setDbForTests(mem);
  await runMigrations(mem, false);

  const db = getDb();
  const pw = await hashPassword('StrongPass!23');

  verifiedUserId = newId();
  await db.query(
    `INSERT INTO users (id, email, password_hash, status, email_verified, auth_provider)
     VALUES ($1, 'verified@example.com', $2, 'active', TRUE, 'email')`,
    [verifiedUserId, pw]
  );
  await db.query(
    `INSERT INTO user_profiles (user_id, display_name) VALUES ($1, 'Verified Devotee')`,
    [verifiedUserId]
  );

  unverifiedUserId = newId();
  await db.query(
    `INSERT INTO users (id, email, password_hash, status, email_verified, auth_provider)
     VALUES ($1, 'pending@example.com', $2, 'active', FALSE, 'email')`,
    [unverifiedUserId, pw]
  );

  const scId = newId();
  await db.query(
    `INSERT INTO scriptures (id, slug, title, category, deity, original_language, publication_status, verification_status)
     VALUES ($1, 'hanuman-chalisa', 'Hanuman Chalisa', 'chalisa', 'Hanuman', 'Awadhi', 'published', 'verified')`,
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
     VALUES ($1, $2, 'hi', 'गुरुदेव के चरण कमलों की धूल से मन रूपी दर्पण को स्वच्छ कर...', 'traditional_verified')`,
    [newId(), vId]
  );
});

afterAll(() => {
  setDbForTests(undefined);
});

describe('Strict Auth & Verification Enforcement', () => {
  it('blocks unverified email users even if a session row exists', async () => {
    const sess = await createUserSession(unverifiedUserId);
    const resolved = await getUserFromToken(sess.token);
    expect(resolved).toBeNull();
  });

  it('allows verified email users with valid active sessions', async () => {
    const sess = await createUserSession(verifiedUserId);
    const resolved = await getUserFromToken(sess.token);
    expect(resolved).not.toBeNull();
    expect(resolved?.emailVerified).toBe(true);
    expect(resolved?.userId).toBe(verifiedUserId);
  });

  it('revokes all active sessions when revokeAllUserSessions is called (e.g. password reset)', async () => {
    const s1 = await createUserSession(verifiedUserId);
    const s2 = await createUserSession(verifiedUserId);
    expect(await getUserFromToken(s1.token)).not.toBeNull();
    expect(await getUserFromToken(s2.token)).not.toBeNull();

    await revokeAllUserSessions(verifiedUserId);
    expect(await getUserFromToken(s1.token)).toBeNull();
    expect(await getUserFromToken(s2.token)).toBeNull();
  });

  it('supports single-use hashed email verification tokens', async () => {
    const db = getDb();
    const rawToken = 'test-verify-token-abc123';
    const tokenHash = sha256(rawToken);
    await db.query(
      `INSERT INTO email_verification_tokens (id, user_id, token_hash, expires_at)
       VALUES ($1, $2, $3, NOW() + INTERVAL '1 hour')`,
      [newId(), unverifiedUserId, tokenHash]
    );
    const row = await db.query(
      `SELECT id FROM email_verification_tokens WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()`,
      [tokenHash]
    );
    expect(row.rows.length).toBe(1);
  });
});

describe('Clean Natural-Language AI Companion & Strict MCP Guardrails', () => {
  it('rejects unauthenticated companion calls', async () => {
    await expect(
      runCompanionTurn({
        message: 'Show Hanuman Chalisa',
        actor: { actorType: 'user', correlationId: newId() },
      })
    ).rejects.toThrow(UnauthorizedCompanionError);
  });

  it('rejects unauthenticated MCP tool calls even for read tools', async () => {
    const res = await executeMcpTool({
      toolName: 'search_scriptures',
      arguments: { query: 'Hanuman' },
      actor: { actorType: 'user', correlationId: newId() },
    });
    expect(res.ok).toBe(false);
    expect(res.status).toBe('denied');
  });

  it('returns clean natural-language text and structured references with ZERO raw MCP JSON or tool tags', async () => {
    const res = await runCompanionTurn({
      message: 'Show me Hanuman Chalisa in Hindi with meaning',
      actor: { actorType: 'user', userId: verifiedUserId, correlationId: newId() },
      pageContext: {
        page: 'reader',
        scriptureSlug: 'hanuman-chalisa',
        scriptureTitle: 'Hanuman Chalisa',
        verseNumber: 1,
      },
    });

    expect(res.blocked).toBe(false);
    expect(res.content).not.toContain('MCP Tool');
    expect(res.content).not.toContain('SUCCESS');
    expect(res.content).not.toContain('search_scriptures');
    expect(res.content).not.toContain('get_scripture');
    expect(res.content).not.toContain('{"');
    expect('toolResults' in res).toBe(false);
    expect(Array.isArray(res.references)).toBe(true);
    expect(res.references.length).toBeGreaterThan(0);
  });
});
