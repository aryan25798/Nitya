# PWA & Offline Audit

- **Service Worker (`public/sw.js`):** Cache version `nityadham-v3`.
- **Strict Privacy Isolation:** Never caches HTML navigations (`req.mode === 'navigate'`), `/superadmin/*`, or ANY `/api/*` endpoint in Cache Storage. Verified via Playwright (`audit-responsive-a11y.spec.ts` Test 5).
- **Static Asset Caching:** Caches `/_next/static/`, `/icons/`, and `/manifest.webmanifest` cleanly with stale-while-revalidate fallback.
- **Offline Storage:** IndexedDB stores scriptures, routines, bookmarks, and Japamala sessions; users can inspect usage and clear local cache from `/settings`.
- **Reconnection Banner:** `UserShell` displays a localized offline status banner when disconnected.
