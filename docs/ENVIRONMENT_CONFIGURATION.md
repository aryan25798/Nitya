# Environment Configuration

Copy `.env.example` to `.env.local` for local development. Never commit `.env.local` or secrets to Git.

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | Prod only | empty | Supabase/PostgreSQL URI; empty uses embedded PGlite at `.local/pgdata` |
| `PGLITE_DATA_DIR` | No | `.local/pgdata` | Directory for local embedded PostgreSQL data |
| `SESSION_SECRET` | Prod | — | Random secret (≥32 chars) for user sessions |
| `ADMIN_SESSION_SECRET` | Prod | — | Random secret (≥32 chars) for admin sessions |
| `CSRF_ALLOWED_ORIGINS` | Prod | localhost | Comma-separated allowed origins |
| `AI_PROVIDER` | No | empty | `openai`, `gemini`, or empty for auto/MCP-direct |
| `AI_FALLBACK_ENABLED` | No | `false` | Explicit cross-provider fallback toggle |
| `OPENAI_API_KEY` | No | empty | Server-only OpenAI key |
| `OPENAI_MODEL` | No | `gpt-4o-mini` | Default OpenAI model |
| `GEMINI_API_KEY` | No | empty | Server-only Gemini key |
| `GEMINI_MODEL` | No | `gemini-2.0-flash` | Default Gemini model |
| `AI_MAX_TOKENS_PER_REQUEST` | No | `1024` | Token ceiling per response |
| `AI_DAILY_REQUEST_LIMIT_PER_USER` | No | `50` | Daily per-user AI request quota |
| `SEED_SUPERADMIN_EMAIL` | No | `superadmin@nityadham.org` | Initial seeded Superadmin email |
| `SEED_SUPERADMIN_PASSWORD` | No | `ChangeMe!Nitya2027` | Initial seeded Superadmin password (rotate immediately) |
| `ALLOW_INSECURE_COOKIES` | Local E2E | `false` | Set `true` only for plain HTTP `127.0.0.1` production-build testing |
