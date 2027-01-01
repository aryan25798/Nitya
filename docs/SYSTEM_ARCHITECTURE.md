# System Architecture

NityaDham uses a modular monolith built on **Next.js 15 (App Router)**, **React 19**, and **TypeScript (strict)**. Two strictly isolated application experiences live under separate Next.js route groups:

- `src/app/(user)/*` — Public User Platform (Digital Pooja Ghar). Zero links, cookies, or state shared with Superadmin.
- `src/app/(superadmin)/superadmin/*` — Enterprise Superadmin Portal. Independent dark slate UI, `nd_admin_session` cookie, server-side RBAC check in `(protected)/layout.tsx`, and edge middleware gate in `src/middleware.ts`.

## Core Layers

1. **Presentation Layer**: Responsive React components using Tailwind CSS tokens (`Day` parchment `#FAF6F0` / `Evening` temple stone `#1A1512`).
2. **API Layer**: RESTful Next.js Route Handlers under `/api/*` (User) and `/api/admin/*` (Superadmin), plus `/api/mcp` (JSON-RPC 2.0 MCP endpoint).
3. **Security & Governance**: `src/lib/security/{password,totp,session,rbac,rate-limit,csrf,sanitize}.ts` and `src/lib/audit/logger.ts`.
4. **AI & MCP Orchestration**: Provider-independent `AIProvider` interface (`openai`, `gemini`) paired with 6 logical MCP domain servers built on `@modelcontextprotocol/sdk`.
5. **Resilient Bulk Engine**: `src/lib/bulk/{types,parsers,exporter,engine}.ts` supporting chunked transactional execution, checkpointing, live RBAC re-verification, and failure recovery.
6. **Database Abstraction**: `src/lib/db/client.ts` transparently selects `PostgresAdapter` (`pg.Pool` for Supabase/PostgreSQL when `DATABASE_URL` is configured) or `PgliteAdapter` (embedded real PostgreSQL WASM for zero-dependency local dev & tests).
7. **Offline-First Layer**: Versioned Service Worker (`public/sw.js` — explicitly bypasses `/superadmin`, `/api/admin`, `/api/auth`, `/api/ai`, `/api/mcp`) and IndexedDB (`src/lib/offline/idb.ts`).
