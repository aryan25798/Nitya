import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createMemoryDb, getDb, setDbForTests } from '@/lib/db/client';
import { runMigrations } from '@/lib/db/migrate';
import { createEncryptedBackup, verifyAndRestoreEncryptedBackup } from '@/lib/db/backup';
import { checkRateLimitAsync } from '@/lib/security/rate-limit';
import { getRuntimeTelemetry, reportError } from '@/lib/observability/monitor';
import { newId } from '@/lib/security/password';

describe('OPS-003/004/005 Hardening: Encrypted Backups, Redis Rate Limit & Observability', () => {
  const tempFiles: string[] = [];

  beforeAll(async () => {
    const db = createMemoryDb();
    setDbForTests(db);
    await runMigrations(db, false);
  });

  afterEach(() => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    vi.restoreAllMocks();
    while (tempFiles.length > 0) {
      const f = tempFiles.pop()!;
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  });

  it('creates AES-256-GCM encrypted backup, rejects wrong key & tampering, and restores cleanly', async () => {
    const db = getDb();
    const id = newId();
    const slug = 'enc-backup-test';
    await db.query(
      `INSERT INTO scriptures (id, slug, title, category, original_language, verification_status, publication_status)
       VALUES ($1,$2,'Encrypted Backup Text','mantra','Sanskrit','verified','published')`,
      [id, slug]
    );

    const outPath = path.join(os.tmpdir(), `nd-test-${Date.now()}.ndbak.enc`);
    tempFiles.push(outPath);
    const key = 'SuperStrongBackupKey!2027';

    const backup = await createEncryptedBackup(db, key, outPath);
    expect(backup.totalRows).toBeGreaterThanOrEqual(1);
    expect(fs.existsSync(outPath)).toBe(true);

    // Raw ciphertext file must NOT contain plaintext title
    const rawContent = fs.readFileSync(outPath);
    expect(rawContent.toString('utf8')).not.toContain('Encrypted Backup Text');

    // Wrong passphrase rejected
    await expect(
      verifyAndRestoreEncryptedBackup(db, 'WrongPassphrase!123456', outPath, { dryRun: true })
    ).rejects.toThrow();

    // Tampered byte rejected by GCM auth tag
    const tamperedPath = `${outPath}.tampered`;
    tempFiles.push(tamperedPath);
    const copy = Buffer.from(rawContent);
    copy[copy.length - 1] = copy[copy.length - 1]! ^ 0xff;
    fs.writeFileSync(tamperedPath, copy);
    await expect(
      verifyAndRestoreEncryptedBackup(db, key, tamperedPath, { dryRun: true })
    ).rejects.toThrow();

    // Delete row and restore from valid encrypted backup
    await db.query('DELETE FROM scriptures WHERE id = $1', [id]);
    const gone = await db.query('SELECT id FROM scriptures WHERE id = $1', [id]);
    expect(gone.rows.length).toBe(0);

    const restored = await verifyAndRestoreEncryptedBackup(db, key, outPath, { dryRun: false });
    expect(restored.verified).toBe(true);
    expect(restored.restoredRows).toBeGreaterThanOrEqual(1);

    const back = await db.query<{ title: string }>('SELECT title FROM scriptures WHERE id = $1', [id]);
    expect(back.rows[0]?.title).toBe('Encrypted Backup Text');
  });

  it('uses Upstash Redis REST pipeline when configured and falls back cleanly on error', async () => {
    // Memory mode when unset
    const mem = await checkRateLimitAsync(`ops:mem:${Date.now()}`, 5, 60_000);
    expect(mem.allowed).toBe(true);
    expect(mem.backend).toBe('memory');

    // Mocked Upstash Redis mode
    process.env.UPSTASH_REDIS_REST_URL = 'https://mock-redis.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'mock-token';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [{ result: 2 }, { result: 1 }, { result: 55_000 }],
      })
    );

    const redisRes = await checkRateLimitAsync('ops:redis:test', 5, 60_000);
    expect(redisRes.allowed).toBe(true);
    expect(redisRes.backend).toBe('upstash_redis');
    expect(redisRes.remaining).toBe(3);

    // Graceful fallback when Redis errors
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network timeout')));
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fb = await checkRateLimitAsync(`ops:fb:${Date.now()}`, 5, 60_000);
    expect(fb.allowed).toBe(true);
    expect(fb.backend).toBe('memory');
    expect(warnSpy).toHaveBeenCalled();
  });

  it('tracks runtime error counts and redacts secrets in structured logs', async () => {
    const before = getRuntimeTelemetry().errorCount;
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await reportError(new Error('Boom with sk-abcdefghijklmnopqrstuvwxyz123456'), { route: '/api/test' });
    const after = getRuntimeTelemetry().errorCount;
    expect(after).toBe(before + 1);
    const logged = String(errSpy.mock.calls[0]?.[0] ?? '');
    expect(logged).toContain('[REDACTED_SECRET]');
    expect(logged).not.toContain('sk-abcdefghijklmnopqrstuvwxyz');
  });
});
