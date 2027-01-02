import { Pool } from 'pg';
import type { DbClient, DbQueryResult, DbTransaction, QueryResultRow } from './types';

declare global {
  // eslint-disable-next-line no-var
  var __nityadhamPgPool: Pool | undefined;
}

export class PostgresAdapter implements DbClient {
  public readonly driver = 'postgres' as const;
  private readonly pool: Pool;

  constructor(connectionString: string) {
    if (!globalThis.__nityadhamPgPool) {
      const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
      const caRaw = process.env.PG_SSL_CA?.trim();
      const rejectUnauthorized =
        process.env.PG_SSL_REJECT_UNAUTHORIZED === 'true' || Boolean(caRaw);
      const sslConfig = isLocal
        ? false
        : caRaw
          ? { ca: caRaw.replace(/\\n/g, '\n'), rejectUnauthorized: true }
          : { rejectUnauthorized };

      globalThis.__nityadhamPgPool = new Pool({
        connectionString,
        max: Number(process.env.PG_POOL_MAX || (process.env.VERCEL ? 5 : 10)),
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
        ssl: sslConfig,
      });
    }
    this.pool = globalThis.__nityadhamPgPool;
  }

  async query<T = QueryResultRow>(sql: string, params: unknown[] = []): Promise<DbQueryResult<T>> {
    const res = await this.pool.query(sql, params);
    return {
      rows: res.rows as T[],
      rowCount: res.rowCount ?? res.rows.length,
    };
  }

  async exec(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async transaction<T>(fn: (tx: DbTransaction) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const tx: DbTransaction = {
        query: async <R = QueryResultRow>(sql: string, params: unknown[] = []) => {
          const res = await client.query(sql, params);
          return {
            rows: res.rows as R[],
            rowCount: res.rowCount ?? res.rows.length,
          };
        },
        exec: async (sql: string) => {
          await client.query(sql);
        },
      };
      const result = await fn(tx);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
    globalThis.__nityadhamPgPool = undefined;
  }
}
