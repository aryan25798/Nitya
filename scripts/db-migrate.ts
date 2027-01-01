import { loadLocalEnv } from '../src/lib/db/load-env';
import { getDb } from '../src/lib/db/client';
import { runMigrations } from '../src/lib/db/migrate';

loadLocalEnv();

async function main() {
  const db = getDb();
  console.log(`[db:migrate] Using driver: ${db.driver}`);
  const applied = await runMigrations(db, db.driver === 'postgres');
  if (applied.length === 0) {
    console.log('[db:migrate] Schema is already up to date.');
  } else {
    console.log(`[db:migrate] Applied migrations: ${applied.join(', ')}`);
  }
  await db.close();
}

main().catch((err) => {
  console.error('[db:migrate] Failed:', err);
  process.exit(1);
});
