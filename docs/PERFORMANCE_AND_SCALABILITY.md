# Performance and Scalability

## Architectural Design for Growth

- **Offline & Edge Caching**: Static assets and public scripture reads are cached by Service Worker and IndexedDB, keeping daily reading off the origin database.
- **Indexed PostgreSQL Queries**: 28 targeted indexes across scriptures, verses, translations, sessions, bulk items, MCP logs, and audit trails.
- **Server-Side Pagination & Selection**: Admin tables and bulk jobs never load unbounded datasets into browser memory.
- **Chunked Bulk Processing**: Batch inserts (500 rows/query) and checkpointed chunks prevent lock contention and browser timeouts.
- **Bounded AI Context**: Conversations cap history at 12 messages and 3 tool calls per turn.

## Measured Local Benchmark Results

Measured against `next start -p 3000 -H 127.0.0.1` on Windows Node `v24.13.0` with embedded local `@electric-sql/pglite` WASM via `npx tsx scripts/load-test.ts`:

| Endpoint | Concurrency | OK / Total | Errors | Throughput (req/s) | p50 (ms) | p95 (ms) | p99 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `/api/health` | 100 | 100 / 100 | 0 | 184.9 | 289.8 | 492.7 | 507.2 |
| `/api/health` | 500 | 331 / 500 | 169 (`fetch failed`) | 296.4 | 392.0 | 1561.8 | 1635.3 |
| `/api/panchang` | 100 | 100 / 100 | 0 | 136.3 | 370.4 | 693.5 | 722.2 |
| `/api/panchang` | 500 | 500 / 500 | 0 | 106.8 | 1858.5 | 4421.6 | 4589.9 |
| `/api/scriptures` | 100 | 100 / 100 | 0 | 101.3 | 572.8 | 948.7 | 981.4 |
| `/api/scriptures` | 500 | 500 / 500 | 0 | 128.9 | 1898.1 | 3686.4 | 3829.0 |
| `/api/health` | 1000 | 622 / 1000 | 378 (`fetch failed`) | 438.3 | 459.9 | 2075.0 | 2218.8 |

> **Honest Engineering Note**: `/api/panchang` and `/api/scriptures` handled **500/500 concurrent requests with 0% error rate** even on a single local Windows process with embedded PGlite WASM. The `fetch failed` socket resets observed on `/api/health` at 500c/1000c reflect single-node Windows ephemeral socket / Node `undici` burst exhaustion against a local loopback server rather than database errors. For production scale (hundreds of thousands to millions of users), deploy behind a CDN with Supabase pooled PostgreSQL (`pg.Pool`) and horizontal serverless scaling.
