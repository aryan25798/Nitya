import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import type { DbClient } from './types';

const MAGIC_HEADER = Buffer.from('NDBAK1', 'ascii'); // 6 bytes
const SALT_LEN = 16;
const IV_LEN = 12;
const AUTH_TAG_LEN = 16;
const MIN_PASSPHRASE_LEN = 16;

// Dependency-ordered list of application tables for deterministic logical backup & restore.
export const BACKUP_TABLES = [
  'content_sources',
  'scriptures',
  'scripture_versions',
  'scripture_verses',
  'translations',
  'transliterations',
  'audio_assets',
  'content_verification_records',
  'festivals',
  'panchang_records',
  'puja_guides',
  'puja_steps',
  'admin_roles',
  'admin_permissions',
  'admin_role_permissions',
  'admin_users',
  'users',
  'user_profiles',
  'user_preferences',
  'playlists',
  'playlist_items',
  'routines',
  'routine_steps',
  'routine_completions',
  'bookmarks',
  'reading_history',
  'japamala_sessions',
  'japamala_goals',
  'reminders',
  'ai_conversations',
  'ai_messages',
  'ai_tool_executions',
  'mcp_server_registry',
  'mcp_execution_logs',
  'bulk_jobs',
  'bulk_job_items',
  'bulk_job_failures',
  'platform_settings',
  'audit_logs',
] as const;

interface BackupPayload {
  format: 'nityadham-logical-backup-v1';
  createdAt: string;
  sha256: string;
  tableCounts: Record<string, number>;
  tables: Record<string, Record<string, unknown>[]>;
}

function deriveKey(passphrase: string, salt: Buffer): Buffer {
  if (!passphrase || passphrase.length < MIN_PASSPHRASE_LEN) {
    throw new Error(`BACKUP_ENCRYPTION_KEY must be at least ${MIN_PASSPHRASE_LEN} characters long.`);
  }
  return crypto.scryptSync(passphrase, salt, 32, { N: 16384, r: 8, p: 1 });
}

function computeTablesHash(tables: Record<string, Record<string, unknown>[]>): string {
  return crypto.createHash('sha256').update(JSON.stringify(tables)).digest('hex');
}

export async function createEncryptedBackup(
  db: DbClient,
  passphrase: string,
  outputPath: string
): Promise<{
  filePath: string;
  tableCounts: Record<string, number>;
  totalRows: number;
  sha256: string;
  bytes: number;
}> {
  const tables: Record<string, Record<string, unknown>[]> = {};
  const tableCounts: Record<string, number> = {};
  let totalRows = 0;

  for (const table of BACKUP_TABLES) {
    try {
      const res = await db.query<Record<string, unknown>>(`SELECT * FROM ${table}`);
      tables[table] = res.rows;
      tableCounts[table] = res.rows.length;
      totalRows += res.rows.length;
    } catch {
      tables[table] = [];
      tableCounts[table] = 0;
    }
  }

  const sha256 = computeTablesHash(tables);
  const payload: BackupPayload = {
    format: 'nityadham-logical-backup-v1',
    createdAt: new Date().toISOString(),
    sha256,
    tableCounts,
    tables,
  };

  const compressed = zlib.gzipSync(Buffer.from(JSON.stringify(payload), 'utf8'));
  const salt = crypto.randomBytes(SALT_LEN);
  const iv = crypto.randomBytes(IV_LEN);
  const key = deriveKey(passphrase, salt);

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const envelope = Buffer.concat([MAGIC_HEADER, salt, iv, authTag, ciphertext]);
  const resolved = path.resolve(outputPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, envelope);

  return { filePath: resolved, tableCounts, totalRows, sha256, bytes: envelope.byteLength };
}

export async function verifyAndRestoreEncryptedBackup(
  db: DbClient,
  passphrase: string,
  inputPath: string,
  options: { dryRun?: boolean } = {}
): Promise<{
  verified: true;
  createdAt: string;
  sha256: string;
  tableCounts: Record<string, number>;
  totalRows: number;
  restoredRows: number;
  dryRun: boolean;
  durationMs: number;
}> {
  const startedAt = Date.now();
  const dryRun = options.dryRun !== false;
  const resolved = path.resolve(inputPath);
  const buf = fs.readFileSync(resolved);

  const minLen = MAGIC_HEADER.length + SALT_LEN + IV_LEN + AUTH_TAG_LEN + 1;
  if (buf.length < minLen || !buf.subarray(0, MAGIC_HEADER.length).equals(MAGIC_HEADER)) {
    throw new Error('Invalid backup envelope header.');
  }

  let offset = MAGIC_HEADER.length;
  const salt = buf.subarray(offset, offset + SALT_LEN); offset += SALT_LEN;
  const iv = buf.subarray(offset, offset + IV_LEN); offset += IV_LEN;
  const authTag = buf.subarray(offset, offset + AUTH_TAG_LEN); offset += AUTH_TAG_LEN;
  const ciphertext = buf.subarray(offset);

  const key = deriveKey(passphrase, salt);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  const compressed = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  const raw = zlib.gunzipSync(compressed).toString('utf8');
  const payload = JSON.parse(raw) as BackupPayload;

  if (payload.format !== 'nityadham-logical-backup-v1') {
    throw new Error(`Unsupported backup format: ${payload.format}`);
  }

  const actualHash = computeTablesHash(payload.tables);
  if (actualHash !== payload.sha256) {
    throw new Error('Backup integrity check failed: SHA-256 mismatch.');
  }

  const totalRows = Object.values(payload.tableCounts).reduce((a, b) => a + b, 0);
  let restoredRows = 0;

  if (!dryRun) {
    await db.transaction(async (tx) => {
      for (const table of BACKUP_TABLES) {
        const rows = payload.tables[table] ?? [];
        for (const row of rows) {
          const cols = Object.keys(row);
          if (cols.length === 0) continue;
          const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(', ');
          const values = cols.map((c) => {
            const v = row[c];
            if (v !== null && typeof v === 'object' && !(v instanceof Date)) {
              return JSON.stringify(v);
            }
            return v;
          });
          const res = await tx.query(
            `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`,
            values
          );
          restoredRows += res.rowCount;
        }
      }
    });
  }

  return {
    verified: true,
    createdAt: payload.createdAt,
    sha256: payload.sha256,
    tableCounts: payload.tableCounts,
    totalRows,
    restoredRows,
    dryRun,
    durationMs: Date.now() - startedAt,
  };
}
