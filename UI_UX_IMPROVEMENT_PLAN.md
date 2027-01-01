# UI_UX_IMPROVEMENT_PLAN.md

Screen-by-screen design and UX improvement plan grounded in NityaDham's actual components and stylesheets.

---

## Global Design System & Navigation (`src/app/(user)/layout.tsx`, `src/app/globals.css`)
- **What works well:** Warm parchment/ivory day palette, calm temple-stone evening mode, clean header + mobile bottom bar, zero ad clutter, 0 horizontal overflows across `320px`–`2560px`.
- **What to improve:**
  1. **P0 — Add "Varishtha Mode" (Large Text / High Contrast) toggle** alongside the Day/Evening toggle in the top bar for elderly devotees.
  2. **P1 — Unify Mobile Bottom Bar vs Companion Access:** `MOBILE_BOTTOM` (`Home, Library, Japa, Panchang, Nitya`) omits **AI Companion** and **Puja**; swap or add a clear quick-access action in Home and Reader so mobile users don't hunt inside the hamburger drawer.
  3. **P1 — Fix Low-Contrast Muted Labels:** Review `text-[10px]` and `text-[11px]` `text-text-muted` micro-labels on parchment & evening themes to guarantee `>= 4.5:1` WCAG AA contrast and `>= 12px` minimum readable size.
  4. **P2 — Subtle Cultural Texture & Focus Indicators:** Replace sharp box-shadow cards with lighter hairline borders, subtle brass accent rules, and visible `focus-visible:ring-2` sandalwood outlines for keyboard users.

---

## Screen-by-Screen Audit & Redesign Plan

### 1. Home (`src/app/(user)/page.tsx`)
- **Current issues:** Hardcoded `शुभ प्रभात` even at 10 PM; hardcoded `New Delhi` Panchang; generic marketing hero instead of a personal sanctuary; zero resume state.
- **Redesign:**
  - Time-aware greeting (*शुभ प्रभात / शुभ दोपहर / शुभ संध्या / शुभ रात्रि*).
  - Top **Today's Sadhana Strip** (for returning guests/users): *Resume [Last Scripture] • [X/Y] Routine Steps Done • [N] Malas Today*.
  - Panchang card automatically uses the user's saved city (`localStorage` / profile).
  - Compact 2-column quick actions instead of 4 identical cards on small screens.

### 2. Sacred Library (`src/app/(user)/library/page.tsx`)
- **Current issues:** No deity filter chips (Hanuman, Shiva, Krishna, Lakshmi, Durga, Ganesha); no sort (duration, alphabetical, recently read); no offline-only toggle ("Show Saved Offline").
- **Redesign:**
  - Add horizontal scrollable **Deity** chips + **"Saved Offline"** pill filter.
  - Display clear **reading time & verse count badge** (e.g., `40 verses • ~8 min`) and an offline download checkmark directly on each card.
  - Add recent search / voice search (`SpeechRecognition` fallback) for elderly users.

### 3. Scripture Reader & Audio (`src/app/(user)/reader/[slug]/page.tsx`)
- **Current issues:** Audio bar sits statically near the top and scrolls out of sight; uses `hi-IN` TTS on IAST Latin text; no verse-level bookmark; no "Ask AI about this verse" trigger.
- **Redesign:**
  - Convert audio bar into a **compact sticky bottom mini-player** (above mobile bottom nav) with play/pause, verse progress, speed, and repeat (`1×/3×/11×/108×`).
  - Add **per-verse action menu** (tiny subtle icons on hover/tap): *Bookmark Verse*, *Explain Simply (AI Slide-Over)*, *Copy Verse + Attribution*, *Create Verse Card (`/cards?slug=...&verse=...`)*.
  - Remember scroll position and typography preferences (`lang`, `fontSize`, `showTranslit`, `showWords`, `showMeaning`) in `localStorage`.

### 4. My Nitya (`src/app/(user)/nitya/page.tsx`)
- **Current issues:** Disconnected from cloud `/api/nitya/routines` & `/api/nitya/playlists`; hardcoded 5-prayer dropdown; no reordering; no visual completion ring.
- **Redesign:**
  - Two clean tabs: **Today's Sadhana** (checkable routines + Sankalpa progress) and **Collections** (saved bookmarks, playlists, Pratah/Sandhya/Weekday presets).
  - Replace hardcoded 5-prayer `<select>` with a searchable picker populated from `/api/scriptures`.
  - Add drag/up-down arrow reordering and a "Clone preset to My Routines" one-tap button on `DEFAULT_COLLECTIONS`.

### 5. Japamala (`src/app/(user)/japamala/page.tsx`)
- **Current issues:** `goal` not persisted; no full-screen zen mode; no custom mantra; no audio feedback; tiny `Undo`/`Reset` buttons.
- **Redesign:**
  - Add **Full-Screen Zen Mode** (hides header/footer, enables Screen Wake Lock, optional subtle Web Audio bead click & Sumeru temple bell).
  - Add **Custom Mantra** input + `Space` / `Enter` keyboard counting support for desktop/accessibility.
  - Place a **confirmation guard** on `Reset Current Mala` so elderly users never accidentally wipe 95 beads!

### 6. Panchang (`src/app/(user)/panchang/page.tsx`)
- **Current issues:** Resets to `New Delhi`; missing Amanta/Purnimanta toggle, Choghadiya, Brahma Muhurta, Gulika Kaal; no "Use My Location" button.
- **Redesign:**
  - Persist selected city in `localStorage` + add GPS **"Detect City"** button (with graceful fallback).
  - Add clean segmented toggle for **Amanta / Purnimanta** and expandable **Daily Muhurat Timeline** (Brahma Muhurta → Sunrise → Abhijit → Rahu Kaal → Sunset → Sandhya).

### 7. Festivals (`src/app/(user)/festivals/page.tsx`)
- **Current issues:** Plain grid with no preparation checklist or reminder action.
- **Redesign:**
  - Highlight the **Next Upcoming Observance** as a hero banner with countdown (*"In 4 days"*), *Prepare Samagri* button, and *Add to Calendar (.ics)* button.

### 8. Guided Puja (`src/app/(user)/puja/[slug]/page.tsx`)
- **Current issues:** Ephemeral samagri checklist; long scrolling page impractical during live puja.
- **Redesign:**
  - Persist samagri checkboxes in IndexedDB.
  - Add prominent **"Start Guided Puja Mode"** button launching step-by-step full-screen cards with large typography, optional Sankalpa name/gotra insertion, Screen Wake Lock, and step audio chime.

### 9. AI Companion (`src/app/(user)/companion/page.tsx`)
- **Current issues:** Dumps raw JSON `<pre>` blocks; no Markdown; `stream: false`; no conversation list sidebar; no action confirmation.
- **Redesign:**
  - Replace `<pre>` JSON dumps with **clean domain UI cards**: *Scripture Result Card (with "Open Reader" link)*, *Panchang Mini-Card*, *Festival Card*, *Puja Card*.
  - Render formatted Markdown (headings, bold, verse blockquotes).
  - Add collapsible **Past Conversations** drawer wired to existing `/api/ai/conversations`.
  - Show an inline **Confirmation Card** (*"Save 'Monday Shiva Routine' to My Nitya?"* → Confirm / Cancel) before mutating tools execute.

### 10. Verse Card Studio (`src/app/(user)/cards/page.tsx`)
- **Current issues:** Ignores `?slug=` query param; no scripture/verse picker; uses `Georgia` canvas font instead of loaded Devanagari webfont.
- **Redesign:**
  - Read `?slug=...&verse=...` on mount and prefill verified verse, meaning, and scholarly attribution automatically.
  - Load `document.fonts.ready` with `Tiro Devanagari` / `Noto Serif Devanagari` before drawing on `<canvas>` so Hindi/Sanskrit matras render crisply on every OS.
  - Add an embedded library verse selector modal + subtle NityaDham watermark toggle.

### 11. Settings & Onboarding (`src/app/(user)/settings/page.tsx`)
- **Current issues:** No first-run optional onboarding (choose language, city, preferred deity/routine).
- **Redesign:**
  - Add lightweight dismissible **3-step Sanctum Setup** (Script/Language → City → Morning/Evening Prayer Time) that configures Home, Panchang, and My Nitya instantly for guests and signed-in users alike.

### 12. Superadmin Portal (`src/components/admin/AdminShell.tsx` & pages)
- Remove duplicate `/superadmin/audit` nav link; filter navigation links by `admin.permissions`.
- Add clear mobile card views for wide admin tables on `< 768px` instead of relying solely on horizontal scrolling.
