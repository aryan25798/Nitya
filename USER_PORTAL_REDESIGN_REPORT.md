# User Portal Redesign Report

## 1. Experience Goal
Transform the public and authenticated User Portal into a calm, luxury-editorial **Digital Pooja Ghar**—never a generic SaaS dashboard or AI template—while preserving strict authentication (zero guest access), multilingual fidelity (`hi`, `hinglish`, `en`, `sa`), offline reading, and the global MCP-backed AI Spiritual Companion.

## 2. Key Changes Implemented
- **Collapsible Sanctuary Rail & Editorial Topbar** — [UserShell.tsx](file:///e:/Industry%20Grade%20projects/Spritual/src/components/user/UserShell.tsx)
  - Desktop left rail smoothly toggles between `w-64` and `w-[74px]` (persisted in `localStorage` as `nd_sidebar_collapsed`).
  - Navigation grouped into three semantic areas: `Nitya` (Home, My Nitya, Japamala), `Library` (Sacred Library, Panchang, Festivals, Puja Vidhi, Verse Cards), and `AI Companion` (AI Companion, Profile & Settings).
  - Slim topbar features dynamic route breadcrumbs (including `/reader/*` → `Sacred Library`), compact `LanguageSelector`, `A+` Varishtha toggle, Day/Evening toggle, and Sign Out.
  - Mobile uses a slide-out navigation drawer plus a clean 5-item bottom navigation bar.
- **Public Sanctuary Auth Experience** — [layout.tsx](file:///e:/Industry%20Grade%20projects/Spritual/src/app/(public)/layout.tsx), [login/page.tsx](file:///e:/Industry%20Grade%20projects/Spritual/src/app/(public)/login/page.tsx), [register/page.tsx](file:///e:/Industry%20Grade%20projects/Spritual/src/app/(public)/register/page.tsx)
  - Two-column editorial sanctuary hero with Bhagavad Gita 4.39 pull-quote and trust pillars (`Verified Texts`, `Private Space`, `Every Device`).
  - Official white-surface Google Sign-In button using `GoogleBrandMark`.
  - Mobile header (`390px`) compacted so `BrandMark` monogram, `LanguageSelector`, and `Create account` CTA fit cleanly without right-edge clipping.
- **Sanctuary Home Dashboard** — [page.tsx](file:///e:/Industry%20Grade%20projects/Spritual/src/app/(user)/page.tsx)
  - Framed with `.manuscript-frame` warm parchment card, time-of-day greeting (`शुभ रात्रि • RATRI`), live today's Panchang readout, real Japamala mala count, and Featured Sacred Texts.
  - Verified both **Day Mode** and **Temple Stone Evening Mode** via real Chromium screenshots.
- **Scripture Reader Enhancements** — [page.tsx](file:///e:/Industry%20Grade%20projects/Spritual/src/app/(user)/reader/[slug]/page.tsx)
  - Added scroll-linked top hairline **reading progress bar**.
  - Added **Focus Reading** distraction-free toggle alongside 4-mode meaning selector (`en`, `hi`, `hinglish`, `sa`), IAST transliteration, word-by-word meanings, `SM`/`MD`/`LG`/`XL` type scale, offline saving, and Verse Card sharing.
- **Global AI Companion Drawer & Sacred Library / Japamala**
  - Single reusable `GlobalCompanion` drawer slides smoothly over any route with live page context (e.g., `Hanuman Chalisa • Verse 1`), zero raw MCP JSON, and crisp suggestion pills.
  - Sacred Library offers guided reading journeys, multilingual search, deity & category filter pills, and offline toggle.
  - Mobile Japamala renders a serene 108-bead circular counter with Undo, Chime On/Off, Zen Mode, and Reset Mala controls.

## 3. Verification Status
- Authenticated journeys, offline reading, multilingual search, 4-language UI switching, and Global Companion clean output all verified by Vitest (**66/66 passed**) and Playwright (see [VISUAL_QA_REPORT.md](file:///e:/Industry%20Grade%20projects/Spritual/VISUAL_QA_REPORT.md)).
- Zero horizontal overflow across all **16 viewports (`320px–2560px`)**.
- Zero uncaught page errors and zero 404 responses on `/favicon.ico` and application routes.
