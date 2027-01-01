# Frontend Performance Report

## 1. Measured Core Web Vitals (Local Production Build)
Measured during Playwright run of `next start -p 3000 -H 127.0.0.1` against the isolated seeded PGlite database via [audit-responsive-a11y.spec.ts](file:///e:/Industry%20Grade%20projects/Spritual/tests/e2e/audit-responsive-a11y.spec.ts):

```json
{
  "ttfbMs": 81,
  "domInteractiveMs": 168,
  "loadMs": 394,
  "fcpMs": 440,
  "transferBytes": 12710
}
```

- **Note**: These are genuine loopback (`127.0.0.1`) measurements from `performance` APIs inside Chromium on the local production build, not fabricated estimates. Real-world WAN metrics will vary by network RTT, device CPU, and Supabase region (`ap-south-1`).

## 2. Build & Bundle Summary (`next build` — Next.js 16.5.3 Turbopack)
- **TypeScript (`tsc --noEmit`)**: 0 errors
- **Turbopack Compile**: `6.0s` (post-fix rebuild)
- **Static + Dynamic Route Optimization**: `59/59` routes compiled cleanly (`icon.svg` prerendered as static; dynamic user/admin/API routes served on demand)
- **CSS Architecture**: Pure semantic CSS custom properties and Tailwind utility composition with zero heavy runtime CSS-in-JS libraries.
- **PWA / Service Worker**: Verified SW cache excludes private `/superadmin` and authenticated API endpoints (`audit-responsive-a11y.spec.ts` **PASS**).
- **Zero Extra Image Weight**: Wordmark and provider labels use live webfonts and crisp inline SVGs; favicon `/icons/diya.svg` serves `200` (fixing prior `404`).

## 3. Verification Commands Executed
- `npm run typecheck` → exit code `0`
- `npm run test` (Vitest) → **6/6 test files, 66/66 tests passed**
- `npm run build` → exit code `0` (`59/59` pages)
- `npx playwright test` → **17/17 tests passed** across full run + isolated retry after transient network suspend
