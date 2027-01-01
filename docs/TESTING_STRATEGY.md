# Testing Strategy

## Automated Test Suites

1. **Unit Tests (`tests/unit/core.test.ts` — Vitest)**: Astronomical Panchang calculations, timezone handling, scrypt password hashing, TOTP RFC 6238 verification, secret redaction, prompt-injection detection, RBAC least-privilege assertions, CSV parser validation/duplicate detection, and export PII scrubbing.
2. **Integration Tests (`tests/integration/backend.test.ts` — Vitest + real PGlite PostgreSQL)**: Audit log immutability trigger, all 31 MCP tools across 6 domains via `InMemoryTransport`, guest denial vs user authorization, bulk import at 1 / 10 / 100 / 1,000 record scales, duplicate job idempotency, pause/resume + partial failure + independent retry without duplication, and mid-flight RBAC permission revocation abort.
3. **E2E Tests (`tests/e2e/ecosystem.spec.ts` — Playwright Chromium)**: User guest flows (Library, Reader Hindi toggle, Offline save, Japamala counter, Panchang, Puja Vidhi, Verse Card canvas, zero admin link leak), responsive viewport overflow checks (`320px` and `1440px`), and full Superadmin E2E (auth redirect, login, scriptures CRUD, bulk dry-run wizard, MCP registry, RBAC matrix, immutable audit logs).
4. **Load Tests (`scripts/load-test.ts`)**: Real HTTP concurrency benchmark against the production build (`npm run start`) at 100, 500, and 1,000 concurrent requests.
