# PERFORMANCE_AUDIT.md

## 1. Core Web Vitals & Page Load (Playwright, Production Build on Localhost)
Measured via browser `PerformanceNavigationTiming` and `PerformanceObserver` paint entries on `/` (`http://127.0.0.1:3000`, isolated PGlite backend):
| Metric | Measured Value | Target | Status |
|---|---:|---:|---|
| TTFB | **15 ms** | `< 800 ms` | **GOOD** |
| DOM Interactive | **41 ms** | — | **GOOD** |
| First Contentful Paint (FCP) | **160 ms** | `< 1,800 ms` | **GOOD** |
| Page Load Event | **162 ms** | — | **GOOD** |
| Document Transfer Size | **13,709 B** (~13.4 kB) | — | **GOOD** |

*Note: LCP/CLS/INP field telemetry requires production RUM + Lighthouse against a deployed HTTPS origin with real network latency.*

## 2. Production Bundle Size (`next build`)
- Shared First Load JS across all routes: **103 kB**
- Edge Middleware: **34.8 kB**
- Typical User Route JS: `169 B` (`/` & `/puja`) to `5.64 kB` (`/reader/[slug]`)
- Typical Superadmin Route JS: `1.63 kB` to `3.81 kB` (`/superadmin/bulk`)
- Total App Routes Built: **52** (zero build errors)

## 3. Controlled Load Test Results (Isolated Local Server, PGlite Backend)
### Public Traffic (`npm run load-test`)
| Endpoint | Concurrency | Total Req | OK | Errors | RPS | P50 (ms) | P95 (ms) | P99 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `/api/health` | 100 | 100 | 100 | 0 | 220.7 | 246.2 | 409.2 | 424.0 |
| `/api/health` | 500 | 500 | 331 | 169* | 399.2 | 339.3 | 1130.5 | 1200.5 |
| `/api/health` | 1000 | 1000 | 597 | 403* | 396.2 | 470.6 | 2296.4 | 2450.0 |
| `/api/panchang` | 100 | 100 | 100 | 0 | 158.0 | 322.9 | 595.9 | 623.7 |
| `/api/panchang` | 500 | 500 | 500 | 0 | 165.1 | 1504.0 | 2863.9 | 2981.3 |
| `/api/scriptures` | 100 | 100 | 100 | 0 | 151.8 | 328.3 | 625.3 | 653.4 |
| `/api/scriptures` | 500 | 500 | 500 | 0 | 123.0 | 1997.5 | 3828.0 | 4028.0 |

*\*`fetch failed` errors at 500c/1000c on `/api/health` reflect single-process Windows Node loopback ephemeral socket exhaustion during synthetic burst — not HTTP 5xx server failures.*

### Administrative Traffic (Authenticated `GET /api/admin/dashboard`)
| Endpoint | Concurrency | Total Req | OK | Errors | RPS | P50 (ms) | P95 (ms) | P99 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `/api/admin/dashboard` | 100 | 100 | 100 | 0 | 28.3 | 1841.7 | 3386.7 | 3522.4 |

### Bulk Import Performance
- **10,000 scripture records** imported cleanly in **1,755 ms** in `tests/integration/backend.test.ts` (chunked multi-row INSERT fast path with per-row error-isolation fallback).

## 4. Scalability Caveat
Do **not** claim million-user capacity from single-node localhost benchmarks. Before marketing high-concurrency capacity, run distributed `k6` load tests against a staging environment matching production Postgres pooling (PgBouncer/Supavisor), CDN caching, and horizontal compute.
