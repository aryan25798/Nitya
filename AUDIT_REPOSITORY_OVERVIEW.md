# AUDIT_REPOSITORY_OVERVIEW.md

**Project:** NityaDham — Digital Pooja Ghar, AI Spiritual Companion, MCP Architecture & Enterprise Superadmin Portal  
**Audit Date:** 2027-01-01  
**Workspace:** `e:\Industry Grade projects\Spritual`

## 1. Architecture Summary
NityaDham is a single-repository Next.js 15 App Router TypeScript ecosystem containing two completely separated web applications backed by shared server-side repositories, PostgreSQL (dual adapter: live Supabase PostgreSQL via `pg` and isolated local/test PGlite via `@electric-sql/pglite`), an MCP host/client layer (`@modelcontextprotocol/sdk`), and provider-independent AI adapters (OpenAI & Gemini).

- **Application A (User Platform):** `src/app/(user)/*` — 12 routes (`/`, `/library`, `/reader/[slug]`, `/nitya`, `/japamala`, `/panchang`, `/festivals`, `/puja`, `/puja/[slug]`, `/companion`, `/cards`, `/settings`) plus PWA manifest (`public/manifest.webmanifest`), Service Worker (`public/sw.js` v2), and IndexedDB offline sync (`src/lib/offline/*`).
- **Application B (Superadmin Portal):** `src/app/(superadmin)/superadmin/*` — Independent dark control-center layout with separate cookie (`nd_admin_session`, `SameSite=Strict`, `HttpOnly`), login (`/superadmin/login`), dashboard, scriptures, users, playlists, panchang, pujas, reminders, AI conversations/providers/MCP, bulk engine, security/RBAC, audit logs, and settings.
- **API Layer:** 51 route handlers under `src/app/api/**`.
- **Database Schema:** 42 public tables across 3 migrations:
  - `supabase/migrations/0001_initial_schema.sql`
  - `supabase/migrations/0002_rls_policies.sql`
  - `supabase/migrations/0003_security_rls_and_indexes.sql` *(added during this audit)*

## 2. Technology Versions (Verified from `package.json`)
| Package | Version | Role |
|---|---|---|
| `next` | `16.5.3` | App Router framework, middleware/proxy, API routes |
| `react` / `react-dom` | `19.2.x` | UI runtime |
| `typescript` | `5.8.2` | Strict static typing |
| `@modelcontextprotocol/sdk` | `1.32.3` | Genuine MCP client/server protocol (`InMemoryTransport`) |
| `pg` | `8.14.1` | Live Supabase PostgreSQL adapter |
| `@electric-sql/pglite` | `0.2.17` | Isolated local/test PostgreSQL adapter |
| `zod` | `4.6.7` | Request/tool schema validation |
| `lucide-react` | `0.487.0` | Iconography |
| `tailwindcss` | `3.4.17` | Responsive styling |
| `vitest` | `3.2.7` | Unit & integration tests |
| `@playwright/test` | `1.51.1` | Browser E2E, responsive, a11y & CWV tests |

## 3. External Integrations
- **Supabase PostgreSQL:** Project `nityadham` (`pmscddianradgvbvvpzh`, region `ap-south-1`, Free tier, `ACTIVE_HEALTHY`).
- **OpenAI API:** Configured via server-side `.env` (`OPENAI_API_KEY`, `gpt-4o-mini`).
- **Google Gemini API:** Optional provider via `GEMINI_API_KEY`.

## 4. Dependency Security Audit (`npm audit --omit=dev`)
- **Removed during audit:** `xlsx@0.18.5` (High: Prototype Pollution `GHSA-4r6h-8v6p-xvw6` & ReDoS `GHSA-5pgg-2g8v-p4x9`). Replaced with zero-dependency OOXML codec `src/lib/bulk/xlsx-codec.ts`.
- **Upgraded (`OPS-002`):** `next@16.5.3`, `zod@4.6.7`, and `@modelcontextprotocol/sdk@1.32.3`.
- **Remaining advisories:** **0 vulnerabilities (0 critical, 0 high, 0 moderate, 0 low)**.

## 5. Technical Debt & Repository Hygiene
- Git repository has **no initial commit yet** (working tree untracked; `.env` is properly ignored by `.gitignore`).
- No automated CI/CD workflow (`.github/workflows/*`) is configured yet.
- Secret scan across `src/`, `public/`, `docs/`, `scripts/`, `supabase/`: **0 hardcoded credentials detected**.
