# NityaDham — Production-Grade Spiritual Ecosystem, MCP Architecture & Enterprise Superadmin Portal

NityaDham is a dual-application digital spiritual platform engineered for authenticity, offline resilience, security, and horizontal scalability:

- **Application A — User Platform (`/`)**: A serene, culturally authentic Digital Pooja Ghar with verified public-domain scriptures, IAST transliteration, word-by-word meanings, Day/Evening themes, audio/TTS recitation (`1×`, `3×`, `11×`, `108×`), offline IndexedDB reading, My Nitya daily routines with guest-to-cloud merge, 108-bead Digital Japamala, astronomical Panchang, Festival calendar, 7 guided Puja Vidhis, Shareable Verse Card Studio, and an MCP-grounded AI Spiritual Companion.
- **Application B — Enterprise Superadmin Portal (`/superadmin`)**: A completely separate, server-authorized administrative control center featuring independent login + TOTP MFA, granular RBAC (5 roles, 24 permissions), complete CRUD with optimistic locking, an enterprise chunked Bulk CRUD & CSV/JSON/XLSX Import/Export engine with pause/resume/cancel/retry recovery, privileged AI conversation inspection (audit-justified), AI provider governance, MCP Server Registry, active session revocation, and PostgreSQL trigger-protected immutable audit logs.

## Quick Start

```bash
npm install
cp .env.example .env.local
npm run db:migrate
npm run db:seed
npm run dev
```

- User Platform: `http://localhost:3000`
- Superadmin Portal: `http://localhost:3000/superadmin/login` (default seeded email/password configured via `SEED_SUPERADMIN_EMAIL` / `SEED_SUPERADMIN_PASSWORD` in `.env.example` — change immediately before production deployment).

## Verification Commands

```bash
npm run typecheck     # Strict TypeScript check
npm run test          # Vitest unit + integration + bulk resilience suite
npm run build         # Next.js 15 production build
npm run test:e2e      # Playwright E2E (user, superadmin, responsive viewports)
npm run load-test     # Real HTTP concurrency benchmark (100/500/1000)
```

## Documentation Index

1. [SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md)
2. [DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md)
3. [API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)
4. [AI_AGENT_ARCHITECTURE.md](docs/AI_AGENT_ARCHITECTURE.md)
5. [MCP_ARCHITECTURE.md](docs/MCP_ARCHITECTURE.md)
6. [MCP_TOOL_CATALOG.md](docs/MCP_TOOL_CATALOG.md)
7. [SUPERADMIN_ARCHITECTURE.md](docs/SUPERADMIN_ARCHITECTURE.md)
8. [RBAC_PERMISSION_MATRIX.md](docs/RBAC_PERMISSION_MATRIX.md)
9. [BULK_OPERATION_DESIGN.md](docs/BULK_OPERATION_DESIGN.md)
10. [SECURITY.md](docs/SECURITY.md)
11. [PRIVACY_AND_DATA_RETENTION.md](docs/PRIVACY_AND_DATA_RETENTION.md)
12. [TESTING_STRATEGY.md](docs/TESTING_STRATEGY.md)
13. [PERFORMANCE_AND_SCALABILITY.md](docs/PERFORMANCE_AND_SCALABILITY.md)
14. [COST_OPTIMIZATION.md](docs/COST_OPTIMIZATION.md)
15. [DEPLOYMENT.md](docs/DEPLOYMENT.md)
16. [BACKUP_AND_RECOVERY.md](docs/BACKUP_AND_RECOVERY.md)
17. [ENVIRONMENT_CONFIGURATION.md](docs/ENVIRONMENT_CONFIGURATION.md)
