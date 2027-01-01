# Design Audit — Digital Pooja Ghar (NityaDham)

## 1. Purpose & Scope
This document captures the pre-redesign visual, architectural, branding, and UX audit of both portals inside the **NityaDham** repository prior to executing the full-platform UI/UX transformation:
- **User Portal** (`src/app/(public)/*` and `src/app/(user)/*`): Sanctuary auth, Home dashboard, Sacred Library, Scripture Reader, Global AI Companion, Japamala, Panchang, Festivals, Puja Vidhi, Verse Cards, My Nitya, Profile & Settings, Privacy, Terms.
- **Superadmin Portal** (`src/app/(superadmin)/superadmin/*`): Independent login and 14 protected enterprise operational modules (Dashboard, Scriptures, Puja Guides, Users, Playlists & Routines, Panchang & Festivals, Reminders, AI Conversations, AI Providers, MCP Registry, Bulk CRUD/Jobs, Audit Logs, Security/RBAC, Settings).

## 2. Key Issues Identified Before Transformation
1. **Fragmented Design Tokens & Flat Visual Hierarchy**
   - Public auth, User Sanctuary, and Superadmin pages mixed ad-hoc Tailwind utility shades (`slate-*`, `amber-*`, raw hex values) without a unified pigment system or semantic CSS variable layer.
   - Evening mode lacked purpose-tuned temple-stone warmth and contrast hierarchy.
2. **Inconsistent Brand Identity & Lack of Asset Registry**
   - No centralized brand configuration (`BRAND_CONFIG`) or documented asset registry mapping source, license, format, dimensions, and placement.
   - Official Google Sign-In button presentation needed strict adherence to Google Identity Brand Guidelines on a white surface.
   - AI provider indicators needed honest typographic labels without fabricated AI logos or fake badges.
3. **Navigation & Reading Experience Gaps**
   - Desktop User Portal navigation needed a collapsible left **Sanctuary Rail** with clear semantic grouping (`Daily Practice`, `Sacred Archive`, `AI Companion`) and a slim editorial topbar with live breadcrumbs.
   - The Scripture Reader needed a scroll-linked top hairline reading progress bar and a distraction-free **Focus Reading** toggle.
4. **Superadmin Portal Parity & Mobile Usability**
   - Superadmin used default dark slate styling rather than a distinct, high-contrast **Warm Obsidian & Antique Brass** identity belonging to the same NityaDham ecosystem.
   - Dashboard KPI cards were static instead of clickable navigation entry points into real operational views.
   - Dense administrative tables (`scriptures`, `users`, `audit`) lacked dedicated mobile record cards (`md:hidden`) for comfortable phone use.
5. **Visual QA Defects Caught During Transformation**
   - Caught during real-browser inspection of 12 captured screenshots (`.local/visual-qa/`):
     - **Public Auth Mobile Header (`390px`)**: `Create account` CTA clipped off the right edge alongside `BrandMark` and `LanguageSelector` — fixed in [layout.tsx](file:///e:/Industry%20Grade%20projects/Spritual/src/app/(public)/layout.tsx).
     - **Superadmin Login Card**: `ENTERPRISE CONTROL CENTER` tagline truncated next to the inline `LanguageSelector` — fixed in [page.tsx](file:///e:/Industry%20Grade%20projects/Spritual/src/app/(superadmin)/superadmin/login/page.tsx).
     - **Reader Topbar Breadcrumb**: Displayed `Home` on `/reader/[slug]` instead of `Sacred Library` — fixed in [UserShell.tsx](file:///e:/Industry%20Grade%20projects/Spritual/src/components/user/UserShell.tsx).

## 3. Preserved Foundations
- All existing security boundaries, zero-guest strict authentication, verified email & Google OAuth (`PKCE S256` + `state`), and Superadmin credentials (`admin` / `admin@123`) were preserved untouched.
- All multilingual support (`hi`, `hinglish`, `en`, `sa`), clean LLM-interpreted MCP responses, and verified scripture data (12 scriptures, 57 verses) remain intact.
