# CRUD Implementation Report

## User Portal Entities
| Entity | Create | Read | Update | Delete | Backend Endpoint | Security / Rules |
|---|---|---|---|---|---|---|
| Personal Nitya (`nitya_entries`) | Yes (AI/API) | Yes (Paginated + Search) | Yes (Edit modal / `PATCH`) | Yes (`ConfirmDialog`) | `/api/nitya/entries`, `/api/nitya/entries/[id]` | `user_id` scoped; canonical `archive` `original_text` immutable; `ai_composed` provenance enforced server-side |
| Sankalpa (`sankalpas`) | Yes | Yes (Paginated) | Yes (Inline title / check-in) | Yes (`ConfirmDialog`) | `/api/nitya/sankalpas`, `/api/nitya/sankalpas/[id]` | `user_id` scoped; RLS enabled; auto-migrates legacy `localStorage` entries |
| Routines (`routines`) | Yes | Yes (Paginated) | Yes (Inline name/time + `PATCH`) | Yes (`ConfirmDialog`) | `/api/nitya/routines` | Batched slug lookup; atomic step replacement |
| Playlists (`playlists`) | Yes | Yes (Paginated) | Yes (`PATCH`) | Yes | `/api/nitya/playlists` | Batched slug lookup; owner-scoped |
| Profile & Preferences | — | Yes | Yes (`displayName`, `city`, languages, theme) | — | `/api/user/preferences` | Authenticated owner only |
| Reminders (`reminders`) | Yes | Yes (Paginated) | Yes (Pause/Resume) | Yes (`ConfirmDialog`) | `/api/reminders`, `/api/reminders/[id]` | Owner-scoped |

## Superadmin Portal Entities
| Entity | Create | Read | Update | Delete | Backend Endpoint | Notes |
|---|---|---|---|---|---|---|
| Scriptures | Yes | Yes (Paginated/CTE) | Yes (Edit modal + optimistic lock) | Yes (`ConfirmDialog`) | `/api/admin/scriptures`, `/[id]` | Audit logged |
| Verses | Yes (Upsert) | Yes (`GET`) | Yes (Load into form & save) | Yes (`DELETE`) | `/api/admin/scriptures/[id]/verses` | Audit logged |
| Festivals | Yes | Yes (Paginated) | Yes (`PATCH` + modal) | Yes (`ConfirmDialog`) | `/api/admin/festivals` | Duplicate slug returns `409` |
| Puja Guides | Yes | Yes (Paginated/CTE) | Yes (`PATCH` + modal) | Yes (`ConfirmDialog`) | `/api/admin/pujas` | Duplicate slug returns `409` |
| Users | — | Yes (Paginated/CTE) | Yes (Suspend/Reactivate) | — | `/api/admin/users`, `/[id]` | Password hashes never selected |
| Playlists / Routines | — | Yes (Paginated/CTE) | — | Yes (`ConfirmDialog`) | `/api/admin/playlists` | Audit logged |
| Reminders | — | Yes (Paginated) | — | Cancel (`ConfirmDialog`) | `/api/admin/reminders` | Audit logged |
