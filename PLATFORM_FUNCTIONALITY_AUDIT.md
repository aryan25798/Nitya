# Platform Functionality Audit — NityaDham (Digital Pooja Ghar)

**Date:** 2027-01-02  
**Scope:** User Portal (`src/app/(user)/*`), Superadmin Portal (`src/app/(superadmin)/*`), API layer (`src/app/api/*`), Database (`supabase/migrations/0001`–`0007`).

## Summary of Audited Gaps & Resolutions
| Area | Finding Before Upgrade | Resolution Implemented |
|---|---|---|
| Personal Sankalpa | Stored only in browser `localStorage` | Added `sankalpas` PostgreSQL table (`0007`) + `/api/nitya/sankalpas` & `[id]` full CRUD with automatic one-time localStorage migration |
| Personal Nitya Library | Read/reorder/delete only; no search, origin/language filter, edit, or pagination | Added `listNityaEntriesPaginated`, `updateNityaEntry` (canonical archive text immutable), `SearchInput`, filters, edit modal, `ConfirmDialog`, `PaginationBar` |
| Routines & Playlists | Missing `PATCH`, N+1 slug lookups in `POST`, unpaginated `GET` | Added batched `ANY($1::text[])` slug lookup, transactional `PATCH`, and backend `q`/`page`/`pageSize` pagination |
| User Profile & Reminders | Profile `displayName` not editable; reminders had no pause/resume UI or pagination | Extended `PATCH /api/user/preferences` (`displayName`, `dailyMalaGoal`, `hapticsEnabled`), bounded `GET /api/reminders`, added Pause/Resume + `ConfirmDialog` |
| Global User Search | Absent | Added authenticated `/api/search` (multilingual + user-isolated `nitya_entries`) and `<GlobalSearch />` (`Ctrl+K` / `Cmd+K`) in `UserShell` |
| User Directories | `/library` lacked sort/pagination bar; `/festivals` & `/puja` lacked search/sort/pagination | Added backend search, filter, sort, and SQL `LIMIT`/`OFFSET` pagination + `<PaginationBar>` across all three |
| Admin Scriptures & Verses | 6 correlated subqueries per row; no edit metadata modal, delete button, or verse list/delete | Rewrote with pre-aggregated CTEs, added Edit modal (`expectedVersion`), Delete with `ConfirmDialog`, and Verse `GET`/`DELETE` CRUD |
| Admin Users, Festivals, Pujas, Playlists, Reminders, AI Convs, Audit, Bulk | Correlated subqueries in users/pujas/playlists/conversations; missing `PATCH` on festivals/pujas; missing pagination/filters on several pages | Rewrote with grouped CTEs, added `PATCH` CRUD on festivals & pujas, standardized `PaginationBar` + debounced `SearchInput` + `ConfirmDialog` |
| Scrollbars | Styled only on `.companion-scroll` | Unified cross-browser slim scrollbar tokens & CSS rules across Day, Evening, and `.admin-portal` Brass Ledger |
