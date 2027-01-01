# UI & UX Improvements

## 1. Visual Identity

All new and updated screens preserve NityaDham's culturally authentic **Digital Pooja Ghar** aesthetic:
- Warm parchment (`#FAF6F0`), soft ivory (`#FFF CF7`), sandalwood (`#B99A62`), muted gold (`#D99B26`), and vermilion (`#C83E2B`) accents in day mode, with temple-stone dark evening mode (`#1A1512`).
- Traditional Devanagari and editorial serif typography (`Cormorant Garamond`, `Noto Serif Devanagari`, `Tiro Devanagari Hindi`, `Lora`, `Plus Jakarta Sans`).
- Zero neon gradients, zero generic AI dashboard styling, and zero unnecessary visual clutter.

## 2. Screen-by-Screen Improvements

### Public Sanctuary Auth Experience (`src/app/(public)/`)
- **`layout.tsx`**: Serene minimal top bar (brand mark, Sign in, Create account) and quiet footer with Privacy & Terms links — no user nav or Global Companion exposed before sign-in.
- **`/login`**: Editorial split layout pairing a Bhagavad Gita 4.39 Sanskrit quote and trust pillars with a refined sign-in card featuring Google OAuth button, email/password fields with show/hide toggle, inline **Resend verification email** recovery when unverified, and Forgot Password link.
- **`/register`**: Clean onboarding form with password visibility toggle, DPDP consent checkbox linking to `/privacy` & `/terms`, and a clear post-signup "Verify your email" state (honestly reporting outgoing email delivery status).
- **`/verify-email`**: Clear loading, verified success, and expired/invalid error states with direct link back to `/login`.
- **`/reset-password`**: Dual-mode flow supporting both requesting a reset link and setting a new password (with confirmation matching and session revocation notice).
- **`/privacy` & `/terms`**: Moved from `(user)/` into `(public)/` so visitors can review legal notices prior to creating an account; copy updated to reflect verified-account-only access.

### Authenticated Shell & Pages (`src/components/user/` & `src/app/(user)/`)
- **`UserShell.tsx`**: Responsive header switching cleanly to a slide-over drawer below `xl`, user initial + display name pill linking to `/settings`, quick `A+` Varishtha large-text toggle, day/evening theme toggle, Sign Out button, and mobile bottom navigation.
- **`GlobalCompanion.tsx`**: Visually unified slide-over drawer matching parchment tokens, subtle context indicator, clean clickable reference chips, and keyboard-safe mobile input bar.
- **`/reader/[slug]`**: Removed the redundant inline `studyVerse` drawer; clicking **Explain** now smoothly opens the single Global Companion with the active verse context, and the floating trigger automatically shifts above the sticky bottom mini-player.
- **`/companion`**: Simplified into a calm, uncluttered full-page view sharing the exact same `CompanionContext` as the drawer.
- **`/settings`**: Removed the obsolete guest login/register form; now displays the authenticated user's **Verified Email** and **Sign-In Provider** badges, Sign Out, daily reminders with `.ics` export, local storage controls, and DPDP data export/deletion.
- **`/nitya` & `/japamala`**: Cleaned legacy guest-only branches and copy while preserving smooth offline caching and cloud sync for authenticated devotees.
