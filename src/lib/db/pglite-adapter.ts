import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import type { DbClient, DbQueryResult, DbTransaction, QueryResultRow } from './types';

declare global {
  // eslint-disable-next-line no-var
  var __nityadhamPgliteMap: Map<string, Promise<PGlite>> | undefined;
}

function getInstanceMap(): Map<string, Promise<PGlite>> {
  if (!globalThis.__nityadhamPgliteMap) {
    globalThis.__nityadhamPgliteMap = new Map();
  }
  return globalThis.__nityadhamPgliteMap;
}

async function getPgliteInstance(dataDir: string): Promise<PGlite> {
  if (dataDir === 'memory://') {
    const db = new PGlite();
    await db.waitReady;
    return db;
  }

  const resolved = path.resolve(/*turbopackIgnore: true*/ process.cwd(), dataDir);
  fs.mkdirSync(resolved, { recursive: true });

  const map = getInstanceMap();
  const existing = map.get(resolved);
  if (existing) return existing;

  const initPromise = (async () => {
    const db = new PGlite(resolved);
    await db.waitReady;
    return db;
  })();

  map.set(resolved, initPromise);
  return initPromise;
}

export class PgliteAdapter implements DbClient {
  public readonly driver = 'pglite' as const;
  private readonly dataDir: string;
  private directInstance: PGlite | null = null;
  private txChain: Promise<unknown> = Promise.resolve();

  constructor(dataDir: string) {
    this.dataDir = dataDir;
  }

  private async instance(): Promise<PGlite> {
    if (this.directInstance) return this.directInstance;
    const inst = await getPgliteInstance(this.dataDir);
    if (this.dataDir === 'memory://') {
      this.directInstance = inst;
    }
    return inst;
  }

  async query<T = QueryResultRow>(sql: string, params: unknown[] = []): Promise<DbQueryResult<T>> {
    const db = await this.instance();
    const run = this.txChain.then(() => db.query<T>(sql, params));
    this.txChain = run.catch(() => undefined);
    const res = await run;
    return {
      rows: res.rows,
      rowCount: res.affectedRows ?? res.rows.length,
    };
  }

  async exec(sql: string): Promise<void> {
    const db = await this.instance();
    const run = this.txChain.then(() => db.exec(sql));
    this.txChain = run.catch(() => undefined);
    await run;
  }

  async transaction<T>(fn: (tx: DbTransaction) => Promise<T>): Promise<T> {
    const db = await this.instance();
    // Serialize concurrent transactions on single-connection PGlite WASM
    const run = this.txChain.then(() =>
      db.transaction(async (pgTx) => {
        const wrapper: DbTransaction = {
          query: async <R = QueryResultRow>(sql: string, params: unknown[] = []) => {
            const res = await pgTx.query<R>(sql, params);
            return {
              rows: res.rows,
              rowCount: res.affectedRows ?? res.rows.length,
            };
          },
          exec: async (sql: string) => {
            await pgTx.exec(sql);
          },
        };
        return fn(wrapper);
      })
    );
    this.txChain = run.catch(() => undefined);
    return run;
  }

  async close(): Promise<void> {
    if (this.dataDir === 'memory://' && this.directInstance) {
      await this.directInstance.close();
      this.directInstance = null;
    }
  }
}
