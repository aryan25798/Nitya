# ACCESSIBILITY_AUDIT.md

## Automated WCAG 2.2 AA DOM Audit (Playwright)
Executed in Chromium at `1280 × 800` across `/`, `/library`, `/japamala`, `/panchang`, `/companion`, and `/superadmin/login`.

| Check | Result | Notes |
|---|---|---|
| `<main>` landmark present (app routes) | **PASS** | Present on all user & portal routes |
| Primary `<h1>` heading present | **PASS** | Verified on all 6 audited routes |
| All `<img>` elements have `alt` attribute | **PASS** | 0 missing `alt` attributes |
| Form controls (`input`, `select`, `textarea`) labeled | **PASS** | Associated `<label>`, `aria-label`, or `placeholder` present |
| Interactive `<button>` accessible names | **PASS** | 0 unnamed icon-only buttons |
| Keyboard `Tab` focusability | **PASS** | Active focus element confirmed on `/` |

## Manual Verification Still Recommended (Not Automated Here)
Automated DOM checks do **not** guarantee full WCAG 2.2 AA conformance. Before public launch, execute:
1. Full screen-reader walkthrough (NVDA on Windows, VoiceOver on iOS/macOS) across Sanskrit/Devanagari scripture reading, Japamala bead counter, and Superadmin bulk confirmation dialogs.
2. Verified contrast-ratio check (`>= 4.5:1` normal text, `>= 3:1` large text) in both **Day** and **Evening** modes and across dark Superadmin tables.
3. Focus-trap and `Escape` dismissal audit inside modal dialogs and mobile drawers.
4. `prefers-reduced-motion` manual inspection on animated transitions.
