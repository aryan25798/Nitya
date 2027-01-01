# Accessibility Report (WCAG 2.2 AA)

## 1. Automated DOM & Keyboard Audit Results
Executed via Playwright in [audit-responsive-a11y.spec.ts](file:///e:/Industry%20Grade%20projects/Spritual/tests/e2e/audit-responsive-a11y.spec.ts) (`WCAG 2.2 AA Automated DOM Audit & Keyboard Focus`):
- **Result**: **PASS** (`5.7s`, 0 failures)
- Verified:
  - Semantic landmarks (`<header>`, `<nav>`, `<aside>`, `<main>`, `<footer>`)
  - Proper heading hierarchy (`<h1>` present and unique per route)
  - Form input labels and explicit `aria-label` associations (`Email address`, `Password`, `Meaning language`, `Primary navigation`, `Account navigation`)
  - Accessible names on icon-only and interactive controls
  - Image `alt` attributes and clean vector iconography

## 2. Visual Contrast & Readability Improvements
- **User Day Mode**: Deep Charcoal ink (`#211B17`) on Warm Ivory (`#FAF7F1`) and Parchment (`#F3EBDD`) maintains high editorial contrast for extended scripture reading.
- **User Evening Mode ("Temple Stone")**: Purpose-tuned Warm Ivory ink (`#F3ECE0`) on `#161210` / `#201A16` rather than harsh CSS inversion, with restrained brass highlights (`#D4A853`).
- **Superadmin `.admin-portal`**: Warm Bone text (`#F2EAE0`) on Warm Obsidian (`#12100E` / `#1A1613`) with high-contrast Antique Brass primary actions (`#D4A853` with dark `#161210` button ink).
- **Varishtha (`A+`) Senior Mode**: Persisted toggle in `UserShell` topbar scales typography comfortably for elderly devotees.
- **Motion Sensitivity**: Respects `prefers-reduced-motion` inside [globals.css](file:///e:/Industry%20Grade%20projects/Spritual/src/app/globals.css).
- **Multilingual Shaping**: Dedicated `Noto Serif Devanagari` / `Noto Sans Devanagari` font stacks with generous line height prevent clipped Hindi/Sanskrit matras.

## 3. Known Scope Boundaries
- Automated DOM checks and visual screenshot inspection were executed in Chromium. A full manual screen-reader pass (NVDA / VoiceOver) and formal third-party color-contrast certification across every dynamic user state remain recommended prior to public launch.
