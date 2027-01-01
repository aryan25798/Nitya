# PWA_OFFLINE_AUDIT.md

## Service Worker Hardening (`public/sw.js` — `CACHE_VERSION = 'nityadham-v2'`)
- **Issue Remediated (`FIND-007`):** Previous `nityadham-v1` only excluded `/superadmin`, `/api/admin`, `/api/auth`, `/api/ai`, `/api/mcp`, and `/api/sync`. Upgraded to `nityadham-v2` to explicitly exclude:
  - `/superadmin`, `/api/admin`, `/api/auth`, `/api/ai`, `/api/mcp`, `/api/sync`
  - `/api/nitya`, `/api/japamala`, `/api/reminders`
  - **All other `/api/*` endpoints** except public read-only catalog routes (`/api/scriptures`, `/api/pujas`, `/api/festivals`).
- **Cache Lifecycle:** Old caches (`k !== CACHE_VERSION`) are deleted automatically during the `activate` event.
- **Verification:** Playwright verified `/sw.js` serves HTTP 200 and contains explicit exclusions for `/superadmin`, `/api/admin`, and `/api/nitya`.

## Offline Storage & Sync Merge (`src/lib/offline/*`, `/api/sync/merge`)
- Static pages (`/`, `/library`, `/nitya`, `/japamala`, `/panchang`, `/festivals`, `/puja`, `/cards`, `/manifest.webmanifest`, `/icons/diya.svg`) are pre-cached for offline reading.
- Guest data persists locally in IndexedDB and merges non-destructively into cloud records on authentication (`/api/sync/merge`), preserving highest Japamala counts (`GREATEST(...)`) and deduplicating playlists/routines/bookmarks.
- `/api/sync/merge` hardened (`FIND-009`, `FIND-013`) with `30 req/min` rate limit and strict `.max()` array bounds.
