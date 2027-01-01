import { PgliteAdapter } from './pglite-adapter';
import { PostgresAdapter } from './pg-adapter';
import type { DbClient } from './types';

declare global {
  // eslint-disable-next-line no-var
  var __nityadhamDbClient: DbClient | undefined;
}

export function getDb(): DbClient {
  if (globalThis.__nityadhamDbClient) {
    return globalThis.__nityadhamDbClient;
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl && (databaseUrl.startsWith('postgres://') || databaseUrl.startsWith('postgresql://'))) {
    globalThis.__nityadhamDbClient = new PostgresAdapter(databaseUrl);
  } else {
    const dataDir = process.env.PGLITE_DATA_DIR?.trim() || '.local/pgdata';
    globalThis.__nityadhamDbClient = new PgliteAdapter(dataDir);
  }
  return globalThis.__nityadhamDbClient;
}

export function setDbForTests(client: DbClient | undefined): void {
  globalThis.__nityadhamDbClient = client;
}

export function createMemoryDb(): DbClient {
  return new PgliteAdapter('memory://');
}
