# Accessibility Audit (WCAG 2.2 AA)

- **Automated DOM Audit (`audit-responsive-a11y.spec.ts` Test 4):** **Passed** (`2.9s`).
  - Verified landmarks (`main`, `header`, `nav`), heading hierarchy, form input labels, button/link accessible names, and image `alt` attributes.
- **Keyboard & Focus Controls:**
  - Global `:focus-visible` antique-gold outline in `globals.css`.
  - `Escape` key closes `GlobalSearch`, `ConfirmDialog`, modals, and clears `SearchInput`.
  - `Ctrl+K` / `Cmd+K` opens `GlobalSearch`.
  - Destructive dialogs use `role="alertdialog"` and `aria-modal="true"`.
- **Varishtha (Senior) Mode & Reduced Motion:**
  - `html[data-mode='senior']` scales typography (`118%`), raises contrast, and enforces `44px` minimum interactive height.
  - `@media (prefers-reduced-motion: reduce)` disables animations and transitions globally.
- **Recommendation:** Conduct a manual screen-reader sweep (NVDA / VoiceOver) before launch.
