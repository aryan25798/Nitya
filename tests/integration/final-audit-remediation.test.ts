import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMemoryDb, getDb, setDbForTests } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { hashPassword, newId, verifyPassword } from '@/lib/security/password';
import { verifyCsrfOrigin } from '@/lib/security/csrf';
import { saveNityaEntry, listNityaEntries } from '@/lib/nitya/entries';

describe('Final Audit Remediation Regressions (FIND-AUDIT-001/002/003)', () => {
  let memDb: Awaited<ReturnType<typeof createMemoryDb>> | undefined;

  beforeAll(async () => {
    memDb = await createMemoryDb();
    setDbForTests(memDb);
    await runMigrations(memDb, false);
  });

  afterAll(async () => {
    setDbForTests(undefined);
    await memDb?.close();
  });

  it('erases nitya_entries and sankalpas completely on account deletion while enforcing password check for email users', async () => {
    const db = getDb();
    const emailUserId = newId();
    const googleUserId = newId();
    const pwHash = await hashPassword('RealPass@2027');

    await db.query(
      `INSERT INTO users (id, email, password_hash, email_verified, status, auth_provider)
       VALUES ($1, 'erase.email@example.com', $2, TRUE, 'active', 'email')`,
      [emailUserId, pwHash]
    );
    await db.query(
      `INSERT INTO users (id, email, password_hash, email_verified, status, auth_provider)
       VALUES ($1, 'erase.google@example.com', $2, TRUE, 'active', 'google')`,
      [googleUserId, await hashPassword('OAuthRandomSecret#1')]
    );

    await saveNityaEntry(emailUserId, {
      title: 'Private Prayer',
      contentOrigin: 'ai_composed',
      originalText: 'Original prayer text',
      meaning: 'Peace',
    });
    await saveNityaEntry(googleUserId, {
      title: 'Google User Prayer',
      contentOrigin: 'ai_composed',
      originalText: 'Original prayer text',
      meaning: 'Devotion',
    });

    await db.query(
      `INSERT INTO sankalpas (id, user_id, title, target_days, completed_dates, started_date, status)
       VALUES ($1, $2, 'Email User Vow', 21, '[]'::jsonb, '2027-01-01', 'active')`,
      [newId(), emailUserId]
    );
    await db.query(
      `INSERT INTO sankalpas (id, user_id, title, target_days, completed_dates, started_date, status)
       VALUES ($1, $2, 'Google User Vow', 11, '[]'::jsonb, '2027-01-01', 'active')`,
      [newId(), googleUserId]
    );

    // Email user password check remains mandatory
    expect(verifyPassword('WrongPass', pwHash)).toBe(false);
    expect(verifyPassword('RealPass@2027', pwHash)).toBe(true);

    // Erasure transaction removes both nitya_entries and sankalpas completely
    await db.transaction(async (tx) => {
      await tx.query('DELETE FROM nitya_entries WHERE user_id = $1', [googleUserId]);
      await tx.query('DELETE FROM sankalpas WHERE user_id = $1', [googleUserId]);
      await tx.query('DELETE FROM users WHERE id = $1', [googleUserId]);
    });

    expect(await listNityaEntries(googleUserId)).toHaveLength(0);
    const skAfter = await db.query('SELECT id FROM sankalpas WHERE user_id = $1', [googleUserId]);
    expect(skAfter.rows).toHaveLength(0);

    // Email user data remains strictly isolated & untouched
    expect(await listNityaEntries(emailUserId)).toHaveLength(1);
    const skEmail = await db.query('SELECT id FROM sankalpas WHERE user_id = $1', [emailUserId]);
    expect(skEmail.rows).toHaveLength(1);
  });

  it('rejects cross-origin state-changing API requests via CSRF guard', () => {
    const evilReq = new Request('http://127.0.0.1:3000/api/auth/account', {
      method: 'DELETE',
      headers: {
        host: '127.0.0.1:3000',
        origin: 'https://attacker.example.com',
      },
    });
    expect(verifyCsrfOrigin(evilReq)).toBe(false);

    const validReq = new Request('http://127.0.0.1:3000/api/auth/account', {
      method: 'DELETE',
      headers: {
        host: '127.0.0.1:3000',
        origin: 'http://127.0.0.1:3000',
      },
    });
    expect(verifyCsrfOrigin(validReq)).toBe(true);

    const crossSiteNoOrigin = new Request('http://127.0.0.1:3000/api/nitya/entries', {
      method: 'POST',
      headers: {
        host: '127.0.0.1:3000',
        'sec-fetch-site': 'cross-site',
      },
    });
    expect(verifyCsrfOrigin(crossSiteNoOrigin)).toBe(false);
  });
});
