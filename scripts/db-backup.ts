import path from 'node:path';
import { loadLocalEnv } from '../src/lib/db/load-env';
import { getDb } from '../src/lib/db/client';
import { createEncryptedBackup } from '../src/lib/db/backup';

async function main() {
  loadLocalEnv();
  const passphrase = process.env.BACKUP_ENCRYPTION_KEY?.trim() || '';
  if (passphrase.length < 16) {
    console.error('[db:backup] ERROR: Set BACKUP_ENCRYPTION_KEY (min 16 characters) in your environment.');
    process.exit(1);
  }

  const outIdx = process.argv.indexOf('--out');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outPath =
    outIdx !== -1 && process.argv[outIdx + 1]
      ? process.argv[outIdx + 1]!
      : path.join('.backups', `nityadham-${stamp}.ndbak.enc`);

  const db = getDb();
  const result = await createEncryptedBackup(db, passphrase, outPath);
  console.log(
    JSON.stringify({
      event: 'db_backup_complete',
      filePath: result.filePath,
      totalRows: result.totalRows,
      bytes: result.bytes,
      sha256: result.sha256,
    })
  );
  await db.close();
}

main().catch((err) => {
  console.error('[db:backup] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
