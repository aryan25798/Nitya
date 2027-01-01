# FEATURE_OPPORTUNITIES.md

Practical, culturally authentic, and differentiated feature opportunities grounded in NityaDham's actual architecture.

---

### F-01: Time-Aware Personal Digital Pooja Ghar Home ("Prahar Home")
- **Priority / Impact / Complexity:** **P0** | High | Medium
- **1. What it does:** Transforms `src/app/(user)/page.tsx` from a static landing page into a living sanctuary that adapts to the current *Prahar* (Brahma Muhurta, Pratah, Madhyahna, Sandhya, Ratri), weekday deity (e.g., Somvar Shiva, Mangalvar Hanuman), active Ekadashi/festival, and the user's own resume state (last scripture, incomplete routine, today's mala count).
- **2. Problem solved:** Eliminates 3–4 taps every morning; stops greeting evening visitors with hardcoded `शुभ प्रभात`.
- **3. User interaction:** Open app → immediately see *Today's Diya Greeting*, one-tap *Resume Reading*, *Today's Routine Progress*, and a weekday prayer suggestion.
- **4. Value:** Strongest Day-1 to Day-30 retention upgrade; makes the platform feel genuinely personal.
- **5. Complexity:** Medium.
- **6. Stack needed:** Frontend + existing `/api/nitya/history`, `/api/nitya/routines`, `/api/japamala/sessions` + local IndexedDB merge (no AI required).
- **7. Zero-cost viability:** **Yes** — 100% deterministic client + cached catalog JSON.
- **8. Risks/Dependencies:** Avoid `force-dynamic` per-user SSR; keep public shell ISR-cached and hydrate personal strip client-side from IndexedDB/API.

---

### F-02: Authentic Complete Corpus + Synchronized Studio Audio & Chanting Pace Trainer
- **Priority / Impact / Complexity:** **P0** | High | Medium–High
- **1. What it does:** Populates full verified verses for all core texts in `src/data/verified-scriptures.ts` (starting with full 40-verse *Hanuman Chalisa*, *Ganesh*, *Durga*, *Shiv Tandava*, *Bhagavad Gita* Ch. 12/18) and wires the existing `audio_assets` table with licensed/public-domain MP3/Opus streams + verse timestamp sync (`verse_timestamps` JSONB), plus Web Audio soft tanpura/bell chime fallback instead of mispronounced IAST TTS.
- **2. Problem solved:** Fixes incomplete texts and eliminates mispronounced Sanskrit/IAST speech synthesis.
- **3. User interaction:** Tap Play → hear authentic recitation with active verse auto-scroll, loop 1×/3×/11×/108×, slow down (`0.75x`) to learn pronunciation.
- **4. Value:** Core credibility moat for Indian devotees and learners worldwide.
- **5. Complexity:** Medium–High (audio curation & timestamping).
- **6. Stack needed:** Frontend player (`reader/[slug]/page.tsx`) + existing `audio_assets` table + object storage (Cloudflare R2 zero-egress free tier / Supabase Storage).
- **7. Zero-cost viability:** **Yes initially** (Cloudflare R2 free tier = 10 GB storage, 0 egress fees).
- **8. Risks/Dependencies:** Strict copyright verification — only public-domain, self-recorded, or explicitly licensed recordings.

---

### F-03: "Varishtha Mode" (Senior & Low-Vision Accessibility Mode)
- **Priority / Impact / Complexity:** **P1** | High | Low
- **1. What it does:** One-tap accessibility profile built specifically for elderly devotees: `+25%` Devanagari/script scaling, ultra-high-contrast Parchment/Ink palette, `>= 48×48px` tap targets, simplified 4-tile home (*Read, Chant, Panchang, Puja*), reduced motion, and sticky font-size persistence.
- **2. Problem solved:** Older adults (a huge demographic for daily Pooja apps) struggle with small `text-xs` chips, subtle muted captions, and dense navigation.
- **3. User interaction:** Toggle *Large / Senior Mode* in header or `/settings`; entire app adapts immediately and persists offline.
- **4. Value:** Immediate family-adoption differentiator (children set it up once for parents/grandparents).
- **5. Complexity:** Low (CSS custom properties + `data-mode="senior"` attribute).
- **6. Stack needed:** Frontend only (`globals.css`, `layout.tsx`, `settings/page.tsx`).
- **7. Zero-cost viability:** **Yes** (zero backend cost).
- **8. Risks/Dependencies:** Re-run Playwright 11-viewport overflow checks with Senior Mode enabled at `320px`.

---

### F-04: Sankalpa & 11 / 21 / 40-Day Anushthan Tracker
- **Priority / Impact / Complexity:** **P1** | High | Medium
- **1. What it does:** Allows devotees to take a personal spiritual vow (*Sankalpa*) — e.g., *"Recite Hanuman Chalisa once daily for 40 days"* or *"Complete 11 malas of Om Namah Shivaya every Monday"* — with progress ring, gentle missed-day grace ("Resume Sankalpa" without guilt), completion certificate card, and optional AI routine generation.
- **2. Problem solved:** Ordinary to-do checklists feel mechanical and break on a single missed day. Traditional *Anushthans* give deep cultural meaning and continuity.
- **3. User interaction:** Choose preset vow or custom goal → daily check-in auto-completes from Reader/Japamala → shareable completion card on Day 40.
- **4. Value:** Proven habit-formation engine tailored authentically to Indian spiritual practice.
- **5. Complexity:** Medium.
- **6. Stack needed:** New lightweight `sankalpas` table (or extending `routines` metadata) + IndexedDB + optional MCP tool `create_sankalpa`.
- **7. Zero-cost viability:** **Yes** — deterministic DB/IndexedDB logic.
- **8. Risks/Dependencies:** Keep streaks compassionate (never punitive gamification).

---

### F-05: Zero-Cost Reminder Engine (`.ics` Calendar + Web Push VAPID)
- **Priority / Impact / Complexity:** **P1** | High | Medium
- **1. What it does:** Makes existing `reminders` table actually deliver notifications via two free channels: (a) downloadable recurring `.ics` calendar events (works offline on iOS/Android/Google Calendar) and (b) browser Web Push notifications using VAPID keys + Service Worker (`public/sw.js`).
- **2. Problem solved:** Currently users can save reminders in `/settings` and via MCP, but nothing ever rings!
- **3. User interaction:** Pick prayer & time → choose *Add to Calendar (.ics)* or *Enable Push Reminder* → receives gentle notification at 7:00 AM or evening before Ekadashi.
- **4. Value:** Directly unlocks daily return visits without SMS/WhatsApp spend.
- **5. Complexity:** Medium.
- **6. Stack needed:** `.ics` generator (pure frontend), `push_subscriptions` table + Web Push cron (GitHub Actions / Vercel Cron).
- **7. Zero-cost viability:** **Yes** (VAPID Web Push has zero per-message fee).
- **8. Risks/Dependencies:** iOS Safari requires app installed to Home Screen (PWA) for Web Push; show clear fallback prompt offering `.ics`.

---

### F-06: Contextual "Tap Any Verse → Study Lens" (Reader ↔ AI Bridge)
- **Priority / Impact / Complexity:** **P1** | High | Low–Medium
- **1. What it does:** Adds subtle per-verse actions inside `reader/[slug]/page.tsx`: *Explain Simply*, *Bookmark This Verse*, *Create Card*, and *Ask Companion* (pre-passing `contextScriptureSlug` & `contextVerseNumber` into `/api/ai/chat`!). Opens a slide-over drawer without losing scroll position.
- **2. Problem solved:** Keeps beginners and curious youth deeply engaged instead of leaving the app to Google verse meanings.
- **3. User interaction:** Tap verse → slide-over displays traditional meaning + optional AI commentary clearly labeled as *AI-Assisted Reflection* + one-tap verse card link (fixed to read `?slug=&verse=`).
- **4. Value:** Makes the AI Companion practically useful right inside the core reading habit.
- **5. Complexity:** Low–Medium.
- **6. Stack needed:** Existing `/api/ai/chat` context fields + Reader drawer + `/cards` query param wiring.
- **7. Zero-cost viability:** **Partial** — AI calls incur token cost only when user explicitly taps *Ask AI*; cache common verse explanations in DB/CDN!
- **8. Risks/Dependencies:** Strict separation between verified traditional translation and AI explanation.

---

### F-07: Festival & Vrat Preparation Timeline (T-3 Days → Parana)
- **Priority / Impact / Complexity:** **P1** | Medium–High | Low–Medium
- **1. What it does:** Enhances `/festivals` and `/panchang` with actionable preparation cards: *3 days before* (shopping samagri checklist persisted in IndexedDB), *Vrat eve* (fasting rules & sattvic food guide), *Day of observance* (puja vidhi + recommended scriptures), and *Next morning* (exact Parana break-fast window).
- **2. Problem solved:** Families constantly search multiple websites for "what to buy for Satyanarayan/Ekadashi" and "when to break fast."
- **3. User interaction:** Tap upcoming Ekadashi/Diwali → interactive timeline with printable/WhatsApp-shareable Samagri list.
- **4. Value:** Massive seasonal viral sharing opportunity across family WhatsApp groups.
- **5. Complexity:** Low–Medium.
- **6. Stack needed:** Extending `festivals` JSON fields + IndexedDB checklist persistence.
- **7. Zero-cost viability:** **Yes**.
- **8. Risks/Dependencies:** Clearly note regional calendar variations (Amanta vs Purnimanta, Smarta vs Vaishnava Ekadashi).

---

### F-08: Guided Step-by-Step Interactive Puja Player ("At-Home Purohit Mode")
- **Priority / Impact / Complexity:** **P2** | High | Medium
- **1. What it does:** Turns `puja/[slug]/page.tsx` from a static scroll page into an interactive step-by-step full-screen ritual player with optional **Sankalpa personalization** (user enters family name, city, sankalpa intention — inserted cleanly into the Sankalpa step), step timer, audio bell chime, persisted samagri checklist, and completion summary.
- **2. Problem solved:** Users performing Diwali/Lakshmi/Ganesh/Satyanarayan puja at home with wet/haldi hands cannot keep scrolling a tiny webpage.
- **3. User interaction:** Check off samagri → tap *Begin Puja* → large auto-spaced step card with giant *Next Step* button, mantra audio, and gentle bell.
- **4. Value:** Category-defining feature during major Indian festivals.
- **5. Complexity:** Medium.
- **6. Stack needed:** Frontend player + persisted IndexedDB checklist + optional Web Audio bell chime.
- **7. Zero-cost viability:** **Yes**.
- **8. Risks/Dependencies:** Keep Wake Lock API (`navigator.wakeLock`) enabled so phone screen does not turn off mid-puja!

---

### F-09: Regional Script & Panchang Tradition Switcher
- **Priority / Impact / Complexity:** **P2** | High | High
- **1. What it does:** Supports authentic human-verified regional scripts & translations (Tamil, Telugu, Bengali, Gujarati, Kannada, Malayalam) plus **Amanta vs Purnimanta** lunar month naming and **Smarta / Vaishnava** Ekadashi distinction in `src/lib/panchang/calculator.ts`.
- **2. Problem solved:** A single Hindi/North-Indian Panchang alienates South, East, and West Indian devotees.
- **3. User interaction:** Pick preferred script & regional tradition once in onboarding/settings; entire app and Panchang adapt.
- **4. Value:** Opens NityaDham to 10× larger regional language market across India and diaspora.
- **5. Complexity:** High (verified linguistic curation, zero naive Unicode replacement).
- **6. Stack needed:** Existing `translations` & `transliterations` schema + calculator tradition flag + regional Google Fonts (`Noto Serif Tamil/Telugu/Bengali/Gujarati/Kannada/Malayalam`).
- **7. Zero-cost viability:** **Yes** (storage & CDN text only).
- **8. Risks/Dependencies:** Never automate sacred script translation without scholarly review.

---

### F-10: Shared Family Pooja Room & Group Sankalpa
- **Priority / Impact / Complexity:** **P3** | Medium–High | High
- **1. What it does:** Private invite-link room where a family (e.g., parents in India + children abroad) shares a combined daily routine, collective mala counter for a family milestone/prayer (e.g., *108 malas for grandparent's health*), and shared festival checklist.
- **2. Problem solved:** Spiritual practice is deeply communal in Indian families, especially across diaspora timezones.
- **3. User interaction:** Create private room → share invite code → see live/synced family mala tally without public social-media noise.
- **4. Value:** Strong organic word-of-mouth growth + natural future Supporter tier feature.
- **5. Complexity:** High (privacy, invite revocation, abuse prevention, RLS policies).
- **6. Stack needed:** New `family_rooms`, `family_room_members` tables + RLS + invite token rotation.
- **7. Zero-cost viability:** **Moderate** — polling/periodic sync fits free tier; avoid heavy realtime WebSockets initially.
- **8. Risks/Dependencies:** Strictly private invite-only (no public comments/feeds to avoid moderation liability).

---

### F-11: Guided Multi-Day Spiritual Learning Journeys ("18 Days of Gita", "7 Days of Peace")
- **Priority / Impact / Complexity:** **P2** | Medium | Low–Medium
- **1. What it does:** Bite-sized 5-minute daily curated reading paths combining 1–2 verified verses, context, reflection prompt, and 1 minute of chanting.
- **2. Problem solved:** Beginners feel overwhelmed opening a 700-verse scripture without a gentle path.
- **3. User interaction:** Pick journey → daily unlock card on Prahar Home → track quiet progress.
- **4. Value:** Ideal onboarding hook for younger urban professionals.
- **5. Complexity:** Low–Medium.
- **6. Stack needed:** Curated JSON curriculum referencing existing verified `scriptures`/`scripture_verses` slugs.
- **7. Zero-cost viability:** **Yes**.
- **8. Risks/Dependencies:** Needs complete verified chapter texts first (`F-02`).
