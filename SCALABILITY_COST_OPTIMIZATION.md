# SCALABILITY_COST_OPTIMIZATION.md

Concrete engineering path to scale NityaDham from initial launch to **1 lakh – 10 lakh+ registered users** while keeping recurring expenditure as low as legitimately possible.

---

## 1. Highest-Impact Immediate Optimizations (Before Paying Anything)

### S-01 (P0): Fix the Japamala 108-POST Write Storm (`src/app/(user)/japamala/page.tsx`)
- **Current defect:** Every bead tap fires `POST /api/japamala/sessions` immediately!
- **Impact at 10,000 daily chanters (1 mala each):** **1,080,000 serverless invocations & DB writes/day** (burns Vercel Hobby + Supabase Free compute in days!).
- **Fix:** Always persist every tap to local **IndexedDB** immediately (zero network cost, zero data loss), and sync to backend only:
  1. Every **18 beads** (or 15s debounce),
  2. Immediately on **Sumeru completion (108)**,
  3. On `visibilitychange` / `pagehide` using `navigator.sendBeacon`.
- **Savings:** **~94% reduction** in serverless invocations & PostgreSQL writes (`108` → `~6` writes/mala).

### S-02 (P0): Edge CDN / ISR Caching for Read-Mostly Catalog Routes
- **Current defect:** `src/app/(user)/page.tsx` uses `export const dynamic = 'force-dynamic'`, and `/api/scriptures`, `/api/festivals`, `/api/pujas`, and `/api/panchang` return uncached dynamic JSON.
- **Fix:**
  - Switch public Home & Puja listing pages to ISR (`export const revalidate = 300`). Load personalized user strips (last read, mala count, routines) **client-side** from IndexedDB/API.
  - Add `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` on `/api/scriptures`, `/api/scriptures/[slug]`, `/api/festivals`, `/api/pujas`, and `/api/panchang` (keyed by date+city).
  - Generate versioned **static JSON bundles** during build or publish for offline bulk scripture downloads served from CDN (zero DB reads for 90% of reading traffic!).
- **Savings:** **10×–50× reduction** in Supabase DB connections and queries.

### S-03 (P1): Cache & Index Superadmin Dashboard Aggregates (`/api/admin/dashboard`)
- **Current defect:** Runs **16 correlated subqueries** (`COUNT(*)` across `users`, `scriptures`, `ai_conversations`, `ai_messages`, `mcp_execution_logs`, `audit_logs`, `japamala_sessions`) on every page load.
- **Fix:**
  - Add covering `created_at` indexes on `users(created_at)`, `ai_conversations(created_at)`, `ai_messages(role, created_at)`, and `mcp_execution_logs(status, created_at)`.
  - Cache dashboard summary JSON for **60 seconds** in memory/Upstash Redis (or add a lightweight daily rollup table once user count passes 50k).

### S-04 (P1): Async Background Chunking for Large Bulk Jobs on Vercel
- **Current defect:** `POST /api/admin/bulk/jobs` executes `processBulkJob()` inline in a single HTTP request. On Vercel serverless (10s Hobby / 60s Pro timeout), importing/updating >5,000 rows over remote Postgres can time out mid-request!
- **Fix:** Keep `createBulkJob()` fast (creates job + items, returns `202 Accepted`), then process chunks asynchronously via bounded client polling (`POST /api/admin/bulk/jobs/[id]/tick` processing 100–250 rows per invocation) or Upstash QStash / Vercel Queues when scaling. Existing checkpointing (`bulk_job_items.status = 'pending'`) already supports this cleanly!

### S-05 (P1): Activate Existing Upstash Redis Rate Limiter & Per-User AI Budgets
- **Current state:** `checkRateLimitAsync()` is already implemented in `src/lib/security/rate-limit.ts`.
- **Action:** Attach a free-tier Upstash Redis database (`UPSTASH_REDIS_REST_URL`/`TOKEN`) so rate limits stay accurate across multiple Vercel Edge/Serverless regions, and enforce `AI_DAILY_REQUEST_LIMIT_PER_USER` per account/guest IP.

### S-06 (P2): Zero-Egress Audio Storage
- **Recommendation:** Store licensed MP3/Opus audio assets in **Cloudflare R2** (10 GB free storage, **$0 egress fees forever**) instead of Supabase Storage or Vercel Bandwidth, which bill heavily for audio streaming egress!

---

## 2. Honest Infrastructure Cost & Free-Tier Reality Check

Free tiers are **quota-limited and subject to change**. Here are the realistic inflection points:

| Scale Stage | Est. MAU | Vercel | Supabase Postgres | Upstash Redis | Audio (R2) | AI API (OpenAI `gpt-4o-mini` / Gemini Flash) | Total Est. Monthly Cost |
|---|---:|---|---|---|---|---|---:|
| **Launch / MVP** | 0 – 5,000 | Hobby ($0)* | Free ($0; 500MB DB, 50k MAU, auto-pauses if idle) | Free ($0; 10k req/day) | Free ($0; 10GB) | ~$0–$15 (strict daily limit + cached Q&A) | **$0 – $15** |
| **Growth** | 25,000 – 100,000 | Pro (~$20/mo) | Pro (~$25/mo; PITR + 8GB DB + no pause) | Pay-as-you-go (~$5–$10/mo) | ~$2–$5/mo | ~$40–$150 (depending on AI usage share) | **~$90 – $210** |
| **Large Scale** | 500,000 – 1,000,000 | Pro + bandwidth / Cloudflare Pages + edge | Small/Medium Compute (~$75–$200+/mo) + Supavisor | ~$20–$40/mo | ~$15–$40/mo | ~$300–$1,200+ (must gate free tier vs Supporter tier!) | **~$410 – $1,500+** |

*\*Note: Commercial/revenue-generating sites on Vercel require upgrading from Hobby to Pro under Vercel's Terms of Service.*

---

## 3. AI Unit Economics (Why Caching & Budgets Matter)
Assuming an average AI Companion turn uses **~1,200 input tokens + ~350 output tokens**:
- On `gpt-4o-mini` ($0.15/1M in, $0.60/1M out): **~$0.00039 per turn** (~₹0.033/turn).
- At 5 AI turns/day × 100,000 active AI users: `15M turns/month` → **~$5,850/month if uncapped!**
- **Cost Controls Required:**
  1. Never call AI for normal scripture reading, Japamala, or Panchang browsing.
  2. Cap free tier at e.g. **10 AI turns/day** (configurable via `platform_settings`).
  3. Cache verified verse explanations (cuts repeat Gita/Chalisa queries by **60–80%**).
  4. Compact tool-result JSON projections before appending to round 2–4 messages.
  5. Offer higher daily AI quota inside an optional future **Supporter / Dakshina** membership.
