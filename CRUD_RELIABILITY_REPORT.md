# CRUD Reliability Report

## Scope & Controls

All single-record CRUD flows for scriptures, prayers, verses, translations, transliterations, audio assets, and integrity diagnostics were audited and hardened for input validation, transactional consistency, error transparency, and RBAC enforcement.

## Single-Record CRUD Matrix

| Entity / Route | Create | Read | Update | Delete | Reliability Safeguards |
|---|---|---|---|---|---|
| `scriptures` (`/api/admin/scriptures`, `/api/admin/scriptures/[id]`) | Atomic `db.transaction()` creating scripture + verses + IAST + 4-lang meanings + optional audio | Paginated list with `audio_stats` CTE & single-record detail + verses | Optimistic locking (`expectedVersion` → `409 Conflict`) + `scripture_versions` snapshot inside `db.transaction()` | `db.transaction()` detaching `nitya_entries.scripture_slug = NULL` before cascading delete; returns `preservedNityaSnapshots` | Auto-slugify from title, all 13 categories, duplicate verse # guard, PG error mapping (`23505→409`, `23514→400`), `isValidUuid(id)` |
| `scripture_verses` (`/api/admin/scriptures/[id]/verses`) | Atomic upsert of verse + `latin_iast` transliteration + `en`/`hi`/`hinglish`/`sa` translations | Ordered by `verse_number ASC` with batched `ANY($1::uuid[])` translation fetch | `ON CONFLICT (scripture_id, verse_number) DO UPDATE` increments `version` | Supported via verse action in editor drawer | Parent scripture existence check (`404`), `isValidUuid(id)`, `db.transaction()` |
| `audio_assets` (`/api/admin/scriptures/[id]/audio`) | HTTPS URL + allowed extension validation (`.mp3`, `.m4a`, `.wav`, `.ogg`, `.opus`, `.aac`), max duration `86400s` | Ordered `created_at DESC` for scripture | Delete + re-add workflow | Scoped `WHERE id = $1 AND scripture_id = $2 RETURNING id` | Parent existence check (`404`), `scriptures.update` RBAC, audit logging |
| `integrity` (`/api/admin/integrity`) | N/A | Read-only `GET` diagnostics (`Cache-Control: private, no-store`) | `POST` dry-run or audited transactional repair (`settings.manage`) | Explicit safe repair actions only | Rejects invalid action names via Zod enum |

## UI Reliability Improvements (`src/app/(superadmin)/superadmin/(protected)/scriptures/page.tsx`)

- Double-submit lock (`submittingCreate`) prevents duplicate submissions.
- Form state is preserved on validation/API error so administrators do not lose entered Sanskrit/Hindi prayer text.
- Destructive scripture deletion requires confirmation via `ConfirmDialog` (`role="alertdialog"`).
- Audio Assets modal and Integrity Check modal (`role="dialog"`, `aria-modal="true"`, labelled close button) operate directly against live backend APIs.

## Verification Evidence

- Unit + integration tests: `npx vitest run` → `10/10` files, `88/88` tests passed.
- End-to-end test: `tests/e2e/prayer-upload-crud.spec.ts` → `1 passed (8.3s)` covering create (`201`), duplicate-slug protection (`409` confirmed on retry), table display, Integrity Check dialog open/close, and `ConfirmDialog` delete (`200`).
