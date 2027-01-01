# Responsiveness Audit

- **Tested Viewports (Playwright Chromium):** All **16 viewports**: `320`, `360`, `375`, `390`, `430`, `480`, `600`, `768`, `820`, `1024`, `1280`, `1366`, `1440`, `1600`, `1920`, and `2560` px.
- **Evidence:**
  - `audit-responsive-a11y.spec.ts` (Tests 2 & 3): **passed** across 11 viewports on both User Portal and Superadmin Portal with zero horizontal overflow.
  - `auth-global-companion.spec.ts` (Tests 2 & 3): **passed** across 11 viewports on `/login`, `/register`, and authenticated routes.
  - `ecosystem.spec.ts` (Test 2): **passed** at `320px` and `1440px`.
  - `visual-qa-16vp.spec.ts` (Tests 1 & 2): **passed** all 16 viewports on both User Portal & Superadmin Portal with zero console errors and zero `404`s.
- **Unified Scrollbar:** Cross-browser slim `6px` rounded scrollbar styled consistently across Day, Evening, and `.admin-portal` Brass Ledger (`globals.css`).
- **Note:** Automated Playwright ran in Chromium; manual spot-checks on physical iOS Safari / Android Chrome / Firefox remain recommended prior to launch.
