# Multilingual Implementation Report

## Overview

NityaDham now supports a platform-wide multilingual experience across four selectable modes:

| Code | Label | Script | Character & Style |
| --- | --- | --- | --- |
| `hi` | `हिंदी — Hindi` | Devanagari | Natural, respectful, grammatically accurate Hindi |
| `hinglish` | `Hinglish — Hindi + English` | Latin (Roman) | Everyday conversational Indian Hindi-English mix |
| `en` | `English` | Latin | Clear English retaining authentic Sanskrit spiritual terms |
| `sa` | `संस्कृतम् — Sanskrit` | Devanagari | Grammatically accurate Sanskrit (distinct from Hindi) |

## What Was Implemented

1. **Database & Preferences Persistence**:
   - Applied migration **`supabase/migrations/0005_multilingual_preferences_and_search.sql`** to live Supabase (`pmscddianradgvbvvpzh`) and local PGlite.
   - Separated `preferred_language` (UI), `ai_language` (AI Companion), and `translation_language` (scripture meanings) on `user_profiles`, added `language_code` to `reminders` and `ai_conversations`, and added `search_aliases` JSONB + GIN indexes on `scriptures`, `puja_guides`, and `festivals`.
   - Added authenticated `GET`/`PATCH /api/user/preferences` syncing DB preferences, active reminders, and the `nd_lang` cookie.
   - Updated `POST /api/auth/register` to persist the user's onboarding language choice.
2. **Centralized I18n Foundation (`src/lib/i18n/`)**:
   - Strongly typed `en.ts`, `hi.ts`, `hinglish.ts`, and `sa.ts` dictionaries with **100% key parity**.
   - Multilingual search normalization (`src/lib/i18n/search.ts`) handling Devanagari Hindi, Sanskrit, Hinglish, and common spelling variants.
   - Verified localized reminder templates (`src/lib/i18n/reminders.ts`) and multilingual `.ics` calendar exports (`src/lib/reminders/ics.ts`).
3. **Global Language Selector & Fonts**:
   - Loaded `Noto_Sans_Devanagari` alongside existing Devanagari/Latin editorial fonts in `src/app/layout.tsx`, with Indic line-height & matra breathing rules in `src/app/globals.css`.
   - Built `LanguageProvider` (`src/components/i18n/LanguageContext.tsx`) and `LanguageSelector` (`src/components/i18n/LanguageSelector.tsx`) supporting compact topbar and card variants.
   - Wired across Public Auth (`/login`, `/register`, layout), Authenticated Shell (`UserShell`, `GlobalCompanion`, `CompanionContext`, `PraharHomeStrip`), all core user pages, and Superadmin (`AdminShell`, `/superadmin/login`, `/superadmin/scriptures`).
4. **Multilingual AI & MCP**:
   - Upgraded `src/lib/ai/orchestrator.ts` and `/api/ai/chat` with shared 4-language system directives (identical across OpenAI and Gemini), `language_code` persistence on `ai_conversations`, and localized prompt-injection & offline fallback messages.
   - Upgraded `scripture`, `panchang`, `puja`, and `reminder` MCP servers with `language` parameters, multilingual alias search, and honest non-substitution for missing translations.
5. **Superadmin Translation Coverage**:
   - `/api/admin/scriptures` now returns `trans_en`, `trans_hi`, `trans_hinglish`, and `trans_sa` counts per scripture.
   - `/superadmin/scriptures` displays coverage badges (`EN`, `HI`, `HGL`, `SA`) and lets editors upsert `meaningHinglish`, `meaningSa`, and explicit provenance (`traditional_verified`, `editorial_reviewed`, `ai_assisted`).

## Security & Compatibility Preserved

- Guest/anonymous access remains disabled; language selection never bypasses authentication.
- Superadmin credentials (`admin` / `admin@123`) and `nd_admin_session` remain completely unchanged.
- Original scripture texts are never overwritten by translations or AI responses.

## Known Remaining Limitations

- Only a subset of seeded scriptures currently have verified `hinglish` and `sa` verse-level translations; unreviewed verses honestly display the missing-translation banner rather than fabricating text or silently substituting English.
- Human Sanskrit scholar review is recommended before marking newly authored `sa` translations as `traditional_verified`.
- Live OpenAI/Gemini provider multilingual output validation depends on active production API keys; automated CI/local tests run with `AI_PROVIDER=none` (see `AI_MULTILINGUAL_AUDIT.md`).
