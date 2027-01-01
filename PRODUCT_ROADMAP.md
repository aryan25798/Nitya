# PRODUCT_ROADMAP.md

Prioritized, cost-conscious roadmap grounded in the actual NityaDham codebase.

---

## Priority Legend
- **P0 — Critical:** Must address before commercial market launch.
- **P1 — High Value:** Strongly improves daily habit retention, UX, trust, or operational efficiency.
- **P2 — Medium Value:** Important expansion for regional scale and deeper differentiation.
- **P3 — Experimental:** Innovative bet to validate with real user demand before heavy investment.

---

## Master Prioritized Backlog

| ID | Initiative | Priority | Complexity | User Impact | Cost Impact | Dependencies | Key Risks / Trade-offs |
|---|---|---|---|---|---|---|---|
| `R-01` | Rotate live Superadmin credentials (`admin`/`admin@123`) & enroll TOTP MFA (`OPS-001`) | **P0** | Low | High (Security) | $0 | Owner approval | Deferred by owner; mandatory before public marketing |
| `R-02` | Fix Japamala 108-POST write storm + persist `goal` to IDB & `/api/japamala/goals` | **P0** | Low | High | Saves ~94% DB writes | None | Sync on unmount with `sendBeacon` to prevent losing tail taps |
| `R-03` | Complete authenticated texts for core 12 scriptures (full 40-verse Hanuman Chalisa, etc.) | **P0** | Medium | High | $0 | Scholarly verification | Never auto-generate verses; verify against public-domain sources |
| `R-04` | Wire `/nitya` cloud pull + `/cards?slug=` loader + Devanagari canvas webfont | **P0** | Low | High | $0 | None | Handle guest vs signed-in merge conflicts cleanly |
| `R-05` | Fix AI Companion: real provider SSE streaming + typed UI cards + Markdown (remove raw JSON dumps) | **P0** | Medium | High | Slightly lower wasted tokens | `AIProvider.streamResponse()` | Ensure SSE aborts cleanly on cancel |
| `R-06` | Admin fixes: remove duplicate `/superadmin/audit` link, force blank AI justification, add bulk preview/approve/XLSX UI | **P0** | Low–Medium | High (Ops) | $0 | None | Test dual-approval with 2 admin accounts |
| `R-07` | DPDP legal sign-off, Grievance Officer env vars, vendor DPAs (`docs/DPDP_DPA_CHECKLIST.md`) | **P0** | Low | High (Trust) | Legal fee (if counsel) | Owner / Counsel | Cannot claim legal compliance from code alone |
| `R-08` | Time-aware Personal Pooja Ghar Home ("Prahar Home") + ISR caching & static catalog CDN | **P1** | Medium | High | Reduces DB reads 10–50× | `R-02`, `R-04` | Keep public shell cached; hydrate personal strip client-side |
| `R-09` | Synchronized licensed studio audio (`audio_assets` + Cloudflare R2) + Web Audio bell fallback | **P1** | Medium–High | High | $0 initially (R2 10GB free) | Audio licensing | Never use unauthorized YouTube rips |
| `R-10` | Zero-cost Reminder Delivery (`.ics` export + VAPID Web Push via Service Worker) | **P1** | Medium | High | $0 | iOS PWA install prompt | Document iOS Safari Home-Screen requirement clearly |
| `R-11` | "Varishtha Mode" (Senior / Low-Vision high-contrast `+25%` scale mode) | **P1** | Low | High | $0 | None | Re-test 320px overflow in Playwright |
| `R-12` | Reader ↔ AI "Tap Any Verse" Study Lens + conversation history drawer + confirmation for mutating MCP tools | **P1** | Medium | High | Controlled (cached explanations) | `R-05` | Visually separate verified text vs AI commentary |
| `R-13` | Scripture Verse/Translation/Audio Editorial Workbench + `scripture_versions` diff/rollback | **P1** | Medium | High (Ops) | $0 | None | Enforce optimistic locking (`expectedVersion`) |
| `R-14` | Festival & Vrat Prep Timelines (T-3 days samagri → fasting rules → parana time) | **P1** | Low–Medium | Medium–High | $0 | Curated vrat metadata | Note regional Amanta/Purnimanta differences |
| `R-15` | Activate Upstash Redis env vars + enforce per-user `AI_DAILY_REQUEST_LIMIT_PER_USER` + dashboard 60s cache | **P1** | Low | Medium–High | $0 free tier initially | Upstash account | Tune limits with real traffic telemetry |
| `R-16` | Sankalpa & 11 / 21 / 40-day Anushthan Tracker (compassionate streaks) | **P2** | Medium | High | $0 | `R-04` | Avoid punitive streak-breaking gamification |
| `R-17` | Guided Step-by-Step Interactive Puja Player (Wake Lock + Sankalpa personalization) | **P2** | Medium | High | $0 | `R-09` (optional chimes) | Test Wake Lock fallback on older browsers |
| `R-18` | Async Serverless Bulk Tick Loop (`POST /api/admin/bulk/jobs/[id]/tick`) | **P2** | Medium | Medium (Ops) | $0 | None | Verify pause/cancel safety across concurrent tabs |
| `R-19` | Regional Scripts (Tamil, Telugu, Bengali, Gujarati, Kannada, Malayalam) + Amanta/Purnimanta Panchang | **P2** | High | High | $0 (CDN text) | Verified native translators | Zero naive Unicode transliteration |
| `R-20` | Guided Multi-Day Learning Journeys ("18 Days of Gita", "7 Days of Peace") | **P2** | Low–Medium | Medium | $0 | `R-03` | Needs complete verified texts |
| `R-21` | Shared Family Pooja Room & Group Sankalpa (invite-only, private) | **P3** | High | Medium–High | Low–Moderate | RLS + invite token rotation | Keep private; avoid public feed moderation burden |
| `R-22` | Optional Ethical Supporter / "Dakshina" Membership (extended AI quota, family rooms, high-bitrate audio) | **P3** | Medium | Medium (Revenue) | Payment gateway fees | Core product PMF | Never paywall scriptures, Japamala, Panchang, or offline mode |

---

## Phased Delivery Timeline

### Phase 0 — Pre-Launch Hardening & Completeness (Weeks 1–3)
Execute `R-01` through `R-07`: turn existing MVP pages into complete, trustworthy, defect-free experiences with full core texts, clean Japamala batching, real AI streaming cards, complete bulk/admin safeguards, and legal/credential readiness.

### Phase 1 — Daily Habit & Trust Engine (Months 1–3)
Execute `R-08` through `R-15`: Prahar Home, Cloudflare R2 studio audio, `.ics` + Web Push reminders, Varishtha (Senior) Mode, Reader ↔ AI Study Lens with human confirmation cards, full Editorial Workbench, Vrat prep timelines, and Redis-backed caching/quotas.

### Phase 2 — Regional Scale & Differentiation (Months 4–6)
Execute `R-16` through `R-20`: 11/21/40-day Sankalpa/Anushthan vows, interactive At-Home Purohit Puja Player, serverless bulk tick loop, verified multi-script regional languages + Amanta/Purnimanta Panchang, and guided multi-day learning journeys.

### Phase 3 — Community Depth & Ethical Sustainability (Months 6–12)
Validate and selectively roll out `R-21` (private Family Pooja Rooms) and `R-22` (optional Supporter/Dakshina tier keeping core devotion 100% ad-free and free forever).
