# PRODUCT_IMPROVEMENT_AUDIT.md

**Product:** NityaDham — Digital Pooja Ghar, AI Spiritual Companion, MCP Architecture & Enterprise Superadmin Portal  
**Audit Date:** 2027-01-01  
**Live Deployment Inspected:** `https://nitya-sandy.vercel.app` (`bom1` Mumbai + Supabase `ap-south-1` `pmscddianradgvbvvpzh`)  
**Repository:** `https://github.com/aryan25798/Nitya` (`main` @ `aa8aa43`)  

---

## 1. Honest Maturity Assessment

**Engineering & Security Maturity: Strong (Beta / Pre-Launch Enterprise Foundation).**  
**Content, Daily Habit UX & Product Completeness: Early MVP (~45% of a market-leading Digital Pooja Ghar).**

The platform already has far stronger engineering bones than typical spiritual web apps: Next.js `16.5.3`, Zod `4.6.7`, `@modelcontextprotocol/sdk@1.32.3`, **0 production npm vulnerabilities**, **42/42 Supabase tables with RLS**, CSRF/CSP/HSTS, dual DB adapters, 6 MCP domains (31 tools), an AES-256-GCM encrypted backup CLI, India DPDP self-service export/erasure APIs, CI/CD workflows, and a tested 10,000-row bulk engine.

However, **inspecting the actual user-facing code reveals critical product gaps between the schema/backend capabilities and what a devotee actually experiences**: several tables and APIs exist in the backend without being wired into the frontend, a few core scripture entries are incomplete samples, and the Japamala and Home pages have real scaling/UX defects that would hurt both retention and infrastructure cost at scale.

---

## 2. Reality Check: Implemented vs Partially Wired vs Missing

| Area | Actual Status in Codebase | Verified Evidence (Exact Files) |
|---|---|---|
| **Home Page** | Partially implemented / static feel | `src/app/(user)/page.tsx` uses `force-dynamic`, hardcodes `शुभ प्रभात` regardless of time of day, hardcodes `New Delhi` for Panchang, and shows no personal resume state (last read, today's routine, mala count). |
| **Sacred Library** | Working, thin content depth | `src/app/(user)/library/page.tsx` + `src/data/verified-scriptures.ts`: 12 scriptures exist, but only **20 total verses** across all 12 texts (e.g., *Hanuman Chalisa* is not the complete 40 chaupais + 3 dohas). Only `Sanskrit`, `Hindi`, `Awadhi` filter options appear despite schema supporting more languages. |
| **Scripture Reader & Audio** | Working reader, weak audio & missing AI bridge | `src/app/(user)/reader/[slug]/page.tsx`: `audio_assets` table exists but is **never rendered/played**; audio falls back to browser `speechSynthesis` passing **IAST Latin text into `hi-IN` voice**. Only `en` / `hi` meanings toggle. Bookmarking hardcodes `verseNumber: 0` (whole-text only, no verse-level bookmark). No "Ask AI about this verse" button even though `/api/ai/chat` accepts `contextScriptureSlug` & `contextVerseNumber`. |
| **My Nitya (Routines & Playlists)** | Half-wired to cloud backend | `src/app/(user)/nitya/page.tsx`: `loadAll()` only reads **IndexedDB** (`idbGetAll`), never pulling `/api/nitya/routines` or `/api/nitya/playlists`! Routines created by the AI Companion via MCP are **invisible** in `/nitya`. Creation form has a hardcoded 5-prayer `<select>`, no multi-step builder or reordering, and completions stay only in local `completedDates` (never synced to `routine_completions`). |
| **Japamala (108 Beads)** | Working offline, severe write-storm bug | `src/app/(user)/japamala/page.tsx`: `handleCount()` fires `POST /api/japamala/sessions` on **every single bead tap** (108 HTTP/DB writes per mala!). `goal` state resets on reload (never persisted to IndexedDB or `/api/japamala/goals`). No custom mantra input, no Web Audio bell/bead click, no keyboard `Space` shortcut, no full-screen zen mode. |
| **Panchang** | Accurate engine, non-sticky preferences | `src/app/(user)/panchang/page.tsx` + `src/lib/panchang/cities.ts`: Solid Jean Meeus/Lahiri calculator, but city always resets to `New Delhi` (no `localStorage`, profile preference, or geolocation). Only 16 preset cities. Missing Amanta vs Purnimanta selector, Choghadiya, Brahma Muhurta, and Gulika Kaal. |
| **Festivals & Vrats** | Working read-only calendar | `src/app/(user)/festivals/page.tsx`: Good links to recommended scriptures, but no vrat preparation checklist, no fasting/parana timing, and no "Add to Calendar (.ics)" / reminder action. |
| **Guided Puja Vidhi** | Working checklist, ephemeral state | `src/app/(user)/puja/[slug]/page.tsx`: `checked` samagri state lives only in React `useState` (lost on refresh), no step-by-step guided timer/mode, no audio mantra playback per step, no Sankalpa personalization (name/gotra/nakshatra). |
| **AI Spiritual Companion** | Working backend, poor consumer UI | `src/app/(user)/companion/page.tsx`: Sends `stream: false` (never streams!); renders raw `JSON.stringify(tr.data, null, 2)` inside `<pre>` blocks directly to devotees; no Markdown rendering; no conversation history sidebar (despite `/api/ai/conversations` existing); no confirmation card before mutating MCP calls. |
| **Shareable Verse Cards** | Partially broken integration | `src/app/(user)/cards/page.tsx`: Reader links to `/cards?slug=...`, but `/cards` **ignores the `?slug=` query param** and always loads hardcoded Bhagavad Gita 2.47! Canvas draws with `Georgia, serif` instead of loaded Devanagari webfonts, which can cause fallback glyph issues across OSes. |
| **Reminders** | Backend CRUD only — **never fires** | `reminders` table + `/api/reminders` exist, and `settings/page.tsx` creates rows, **but zero notification delivery worker/Web Push/email/ICS exporter exists**. Reminders never actually notify users. |
| **Superadmin Portal** | Strong API foundation, partial UI | `AdminShell.tsx` duplicates `/superadmin/audit` twice in `NAV_GROUPS` and does not filter nav items by `admin.permissions`. `scriptures/page.tsx` lacks verse/translation/audio editor modal; `bulk/page.tsx` lacks file dropzone, `.xlsx` button, preview confirmation modal, dual-approval `approve` button, and failure CSV download link. `ai/conversations/page.tsx` pre-fills a default justification string, weakening audit intent. |
| **Security & Compliance** | Strong code posture | `OPS-001` (`admin`/`admin@123` + MFA) deferred by owner; DPDP technical controls complete (`/privacy`, `/terms`, export/delete APIs), pending legal counsel review & Grievance Officer designation. |

---

## 3. Product Experience Improvements (High-Leverage Fixes)

1. **P0 — Complete Authenticated Texts for Core Library:** Expanding the seeded texts (especially full 40 chaupais + 3 dohas of *Hanuman Chalisa*, complete *Shiv Tandava*, *Ganesha Pancharatnam*, *Durga Chalisa*, *Vishnu Sahasranamam* summary/chapters, and full *Bhagavad Gita* Ch. 12 & 18) transforms the app from a demo into a genuinely trustworthy daily companion.
2. **P0 — Fix the 4 Half-Wired Core Flows:**
   - Wire `/nitya` to fetch & merge `/api/nitya/routines` + `/api/nitya/playlists` + `routine_completions`.
   - Wire `/cards?slug=...&verse=...` to pre-load actual verse text, meaning, and scholarly attribution from `/api/scriptures/[slug]`.
   - Fix Japamala write storm (debounce/sync every 9–18 beads, on Sumeru completion, on pause/visibilitychange) and persist `goal` to IndexedDB + `/api/japamala/goals`.
   - Persist selected Panchang city + calendar preference in `localStorage` + `user_preferences`.
3. **P1 — Make Home Feel Like Entering a Personal Digital Pooja Ghar:** Replace static hero text with time-aware greetings (*Brahma Muhurta / Pratah / Madhyahna / Sandhya / Ratri*), a **Resume Where You Left Off** strip (last scripture + verse, today's incomplete routine, today's mala progress), and **One-Tap Today's Prayer** based on weekday + active festival/Ekadashi.
4. **P1 — Build Real Reminder Delivery (Zero-Cost First):** Offer one-click **`.ics` Calendar Export** (works everywhere offline/free) + **Web Push (VAPID via Service Worker)** so scheduled Hanuman Chalisa / Ekadashi reminders genuinely reach devotees without SMS/WhatsApp spend.
5. **P1 — Elderly & Low-Vision Accessibility ("Varishtha Mode"):** A single prominent toggle in the header/settings that increases base font scale (`+25%`), enforces minimum `48×48px` touch targets, disables subtle animations, raises contrast, simplifies navigation to 4 big tiles (*Read, Chant, Panchang, Puja*), and enables spoken voice guidance.

---

## 4. Business & Market Differentiation

Most existing spiritual apps suffer from **intrusive full-screen video ads**, cluttered horoscopes/astrology upsells, unverified copied lyrics, and zero offline support. NityaDham can win trust through:

- **Ad-Free Sanctuary Promise:** Never show pop-ups or banner ads inside scriptures, Japamala, or pujas.
- **Scholarly Provenance Badge:** Visually distinguish **Verified Traditional Heritage** (exact source attribution) from **AI-Assisted Explanation**.
- **True Offline-First + Guest-First:** Elderly users in temples or low-signal homes can read, chant, and run pujas without login or internet.
- **Natural Day-7+ Retention Loop:** Time-of-day home + weekday prayers (Mon Shiva, Tue Hanuman, Thu Vishnu/Guru, Fri Lakshmi) + Sankalpa/Anushthan streaks + Ekadashi/Pradosh T-1 evening prep reminders.

### Ethical Monetization (Free Core Forever)
- **Always Free:** All scriptures, transliterations, traditional meanings, Japamala, Panchang, festivals, basic puja guides, offline reading, and guest mode.
- **Optional Future Supporter / "Dakshina" Tier:** Extended AI Companion monthly token quota, family shared Pooja Rooms, high-bitrate studio audio downloads, custom printable Sankalpa/Puja PDF kits, and optional temple/charitable seva sponsorships (transparent, zero dark patterns).

---

## 5. Features to Simplify or Remove

- **Remove** raw `JSON.stringify(tr.data)` `<pre>` blocks from `src/app/(user)/companion/page.tsx` (confuses devotees; show clean typed cards instead).
- **Remove** the duplicate `/superadmin/audit` link in `src/components/admin/AdminShell.tsx` (appears in both *Overview* and *Security & Settings*).
- **Simplify** the mental model between **Playlists** and **Routines** in `/nitya`: unify into one intuitive "My Sadhana" view with clear tabs (*Today's Routine* vs *Saved Collections*) instead of making users guess the difference.
- **Simplify** `ai/conversations/page.tsx`: remove the pre-filled `"Quality assurance & safety audit review"` default text in the audit justification box so admins must actively enter a genuine reason.

---

## 6. Top 5 Hidden Problems & Overlooked Risks

1. **Silent Write Storm in Japamala (`108` POSTs/mala):** At 10,000 daily devotees completing 1 mala each, that is **1.08M unnecessary serverless invocations + DB writes per day** just from chanting!
2. **Incomplete Core Scripture Texts Risk Losing Trust Immediately:** A devotee opening *Hanuman Chalisa* expecting 40 verses and seeing only a subset will immediately abandon the platform.
3. **Browser TTS Pronunciation Risk:** Passing IAST Latin diacritics (`śrīguru carana`) into a `hi-IN` Web Speech voice mispronounces sacred mantras. Culturally, wrong pronunciation hurts credibility more than having no audio.
4. **In-App Reminders Don't Fire:** Showing a working "Save Reminder" form when no delivery scheduler/push exists breaks user trust the very next morning at 7:00 AM.
5. **Single-Process Vercel Serverless Limits for Large Bulk Jobs:** Running a 10,000-row synchronous `processBulkJob()` inside `POST /api/admin/bulk/jobs` risks hitting Vercel Hobby/Pro serverless timeouts (10s–60s) on real network Postgres latency.
