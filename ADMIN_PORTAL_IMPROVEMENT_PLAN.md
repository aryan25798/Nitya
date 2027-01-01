# ADMIN_PORTAL_IMPROVEMENT_PLAN.md

Practical enhancements to transform NityaDham's Superadmin Portal (`src/app/(superadmin)/superadmin/*`) from a solid API console into a fast, safe, daily editorial & operations workbench.

---

## 1. Navigation & RBAC UX (`src/components/admin/AdminShell.tsx`)
- **AP-01 (P0): Remove duplicate `/superadmin/audit` sidebar link.** Currently listed in both *Overview* (`Activity & Audit`) and *Security & Settings* (`Audit Logs`). Keep one clear home under *Security & Settings* and replace the Overview slot with a genuine *Platform Health* link (reading `/api/health`).
- **AP-02 (P1): Permission-filter sidebar items.** `AdminShell` receives `admin.permissions` but renders every link to every role (e.g., `read_only_auditor` sees `Bulk CRUD & Jobs` and `AI Providers` only to hit 403 on click). Hide or visually mark restricted items while keeping backend RBAC authoritative.

## 2. Scripture & Content Editorial Workbench (`scriptures/page.tsx`)
- **AP-03 (P0): Build Verse, Translation, Transliteration & Audio Editor.** Backend API `/api/admin/scriptures/[id]/verses` and tables `translations`, `transliterations`, `audio_assets`, `scripture_versions` already exist, **but `scriptures/page.tsx` only creates metadata headers and toggles publish!** Add a dedicated drawer/page (`/superadmin/scriptures/[id]`) allowing Content Admins to:
  - Add/edit/reorder verses in Devanagari + IAST + English/Hindi/regional meanings + word-by-word glossary.
  - Attach licensed audio URLs (Cloudflare R2) and verse timestamps.
  - Preview rendered Reader view before publishing.
  - Diff & restore prior snapshots from `scripture_versions`.
- **AP-04 (P1): Dedicated Verification Workflow Queue.** Filter pill for `draft → pending_review → verified → published` showing reviewer notes from `content_verification_records` and scholarly attribution completeness checks (block publishing if `source_id` or `copyright_info` is missing!).

## 3. Enterprise Bulk Operations UI (`bulk/page.tsx`)
- **AP-05 (P0): Wire Existing Backend Safeguards Into the UI.** Several built-in backend features lack UI controls:
  - Add **drag-and-drop file upload** supporting `.csv`, `.json`, AND **`.xlsx`** (backed by our zero-dep `xlsx-codec.ts`!).
  - Add **entity selector** for exports (`scriptures`, `users`, `festivals`, `puja_guides`, `playlists`, `routines`).
  - Add mandatory **Dry-Run Preview Modal** calling `/api/admin/bulk/preview` before any destructive `bulk_delete`, requiring typed confirmation count when `requiresStrongConfirmation === true`.
  - Show **`Approve` button** on `awaiting_approval` jobs (enforcing second-administrator dual approval visibly).
  - Add **Failure Report CSV Download** link (`/api/admin/bulk/jobs/[id]/failures?download=true&format=csv`).
- **AP-06 (P1): Chunked Serverless Tick Loop.** Drive long-running jobs cleanly in 100–250 row HTTP ticks with a live progress bar, ETA, and safe Resume/Cancel buttons so Vercel serverless never times out on 10,000+ rows.

## 4. AI Conversation Governance (`ai/conversations/page.tsx`)
- **AP-07 (P0): Remove Pre-Filled Audit Justification.** Line 20 pre-fills `reason = 'Quality assurance & safety audit review'`, which lets admins click *Inspect* without entering an actual case/ticket reason! Make it start empty and disable *Inspect* until `>= 10` meaningful characters are entered.
- **AP-08 (P1): Search, Filter, Pagination & Incident Review.** Add server-side filters (user ID, conversation ID, provider, model, status=`flagged`/`error`, date range, cursor pagination) plus expandable redacted tool arguments & error stack summaries.
- **AP-09 (P1): Provider Cost & Token Dashboard (`ai/providers/page.tsx`).** Add estimated monthly USD/INR spend chart based on `ai_messages` token sums + live daily quota utilization bar + one-click *"Emergency Disable AI (Fallback to Direct MCP)"* kill switch.

## 5. Security, Audit & Operations (`security/page.tsx`, `audit/page.tsx`)
- **AP-10 (P1): Audit Log Export & Anomaly Alerts.** Add CSV/JSON export of filtered `audit_logs`, correlation-ID drilldown, and highlight high-risk events (`bulk.delete`, `conversation.inspect_privileged`, `rbac.permission_denied`, `admin.status_suspended`).
- **AP-11 (P1): User Support View Improvements.** Add search/pagination, account status filter, safe DPDP export trigger, and clear confirmation dialog before suspending a user (which revokes active sessions).
