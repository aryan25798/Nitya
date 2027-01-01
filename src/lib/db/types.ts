export interface QueryResultRow {
  [column: string]: unknown;
}

export interface DbQueryResult<T = QueryResultRow> {
  rows: T[];
  rowCount: number;
}

export interface DbTransaction {
  query<T = QueryResultRow>(sql: string, params?: unknown[]): Promise<DbQueryResult<T>>;
  exec(sql: string): Promise<void>;
}

export interface DbClient extends DbTransaction {
  readonly driver: 'pglite' | 'postgres';
  transaction<T>(fn: (tx: DbTransaction) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
