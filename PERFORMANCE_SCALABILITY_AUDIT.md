# Performance & Scalability Audit

## Measured Core Web Vitals (Playwright — Local Isolated Production Build)
From `audit-responsive-a11y.spec.ts` Test 5 (`CORE_WEB_VITALS_HOME`):
- **TTFB:** `50 ms`
- **DOM Interactive:** `106 ms`
- **Page Load:** `267 ms`
- **FCP:** `244 ms`
- **Transfer Bytes:** `13,137 B`

## Controlled Local Concurrency Load Test (`scripts/load-test.ts`, isolated PGlite @ `127.0.0.1:3105`)
| Endpoint | Concurrency | OK | Errors | RPS | p50 (ms) | p95 (ms) | p99 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `/api/health` | 100 | 100 | 0 | 49.3 | 1991.0 | 1994.7 | 2008.4 |
| `/api/health` | 500 | 331 | 169 (`fetch failed`) | 311.5 | 826.1 | 1557.9 | 1561.2 |
| `/api/health` | 1000 | 732 | 268 (`fetch failed`) | 324.3 | 2294.8 | 3036.5 | 3041.1 |
| `/api/panchang` (unauth `401`) | 100 | 0 | 100 (`401`) | 487.8 | 191.8 | 195.4 | 195.4 |
| `/api/panchang` (unauth `401`) | 500 | 0 | 500 (`401`) | 526.9 | 695.8 | 898.7 | 901.0 |
| `/api/scriptures` (unauth `401`) | 100 | 0 | 100 (`401`) | 416.3 | 231.5 | 232.2 | 232.4 |
| `/api/scriptures` (unauth `401`) | 500 | 0 | 500 (`401`) | 525.7 | 902.4 | 909.2 | 909.6 |

## Interpretation & Scaling Guidance
- Single-process embedded PGlite handles **100 concurrent `/api/health` requests with 0% error rate**. Above 500–1000 concurrent connections on Windows localhost loopback, single-node TCP backlog saturation produces `fetch failed` errors (expected for single local dev/test process).
- `/api/panchang` and `/api/scriptures` correctly rejected 100% of unauthenticated load requests with `401`.
- **Database optimizations applied:** Grouped CTEs replaced correlated count subqueries across `/api/scriptures`, `/api/admin/scriptures`, `/api/admin/users`, `/api/admin/pujas`, `/api/admin/playlists`, and `/api/admin/ai/conversations`; batched `ANY($1::text[])` replaced N+1 slug lookups in routines/playlists; 7 targeted composite/partial indexes added in `0007`.
- **Production Scaling Path:** Managed Supabase PostgreSQL pooling + Upstash Redis shared rate limiting (`OPS-003`) + Vercel serverless horizontal scaling. Do NOT claim unlimited or multi-lakh concurrency without staging load tests against managed Postgres + Redis.
