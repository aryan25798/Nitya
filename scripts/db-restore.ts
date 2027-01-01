import { loadLocalEnv } from '../src/lib/db/load-env';
import { getDb } from '../src/lib/db/client';
import { verifyAndRestoreEncryptedBackup } from '../src/lib/db/backup';

async function main() {
  loadLocalEnv();
  const passphrase = process.env.BACKUP_ENCRYPTION_KEY?.trim() || '';
  if (passphrase.length < 16) {
    console.error('[db:restore] ERROR: Set BACKUP_ENCRYPTION_KEY (min 16 characters) in your environment.');
    process.exit(1);
  }

  const fileIdx = process.argv.indexOf('--file');
  const inputPath = fileIdx !== -1 ? process.argv[fileIdx + 1] : undefined;
  if (!inputPath) {
    console.error('[db:restore] ERROR: Pass --file <path-to-backup.ndbak.enc>');
    process.exit(1);
  }

  const apply = process.argv.includes('--apply');
  const db = getDb();
  const result = await verifyAndRestoreEncryptedBackup(db, passphrase, inputPath, { dryRun: !apply });
  console.log(JSON.stringify({ event: apply ? 'db_restore_applied' : 'db_backup_verified', ...result }));
  await db.close();
}

main().catch((err) => {
  console.error('[db:restore] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
