# Language Architecture

## 1. Separation of Language Concepts

NityaDham explicitly separates five distinct concepts instead of collapsing them into one field:

| Concept | Storage / Source | Values |
| --- | --- | --- |
| **UI Language** | `user_profiles.preferred_language` + `nd_lang` cookie | `hi`, `hinglish`, `en`, `sa` |
| **AI Companion Language** | `user_profiles.ai_language` + `ai_conversations.language_code` | `hi`, `hinglish`, `en`, `sa` |
| **Scripture Original Language** | `scriptures.original_language` | e.g., `Sanskrit`, `Awadhi`, `Hindi` |
| **Scripture Primary Script** | `scriptures.primary_script` / `user_profiles.preferred_script` | `Devanagari`, `IAST`, `Latin` |
| **Translation Language** | `user_profiles.translation_language` + `translations.language_code` | `en`, `hi`, `hinglish`, `sa` |

## 2. File Structure

```text
src/lib/i18n/
  types.ts                 # AppLanguage, SUPPORTED_LANGUAGES, LANGUAGE_META, normalizeLanguage()
  index.ts                 # getDictionary(), translate(), formatLocalizedDate(), formatLocalizedTime()
  server.ts                # getServerLanguage() (DB preference > nd_lang cookie > 'en')
  search.ts                # normalizeMultilingualQuery() across Devanagari/Sanskrit/Hinglish/English
  reminders.ts             # Localized morning/evening/general notification & .ics strings
  dictionaries/
    en.ts                  # Master strongly typed TranslationDictionary
    hi.ts                  # Natural Devanagari Hindi
    hinglish.ts            # Natural Roman-script Hinglish
    sa.ts                  # Classical-yet-clear Devanagari Sanskrit

src/components/i18n/
  LanguageContext.tsx      # React provider, DB hydration, cookie sync, PATCH /api/user/preferences
  LanguageSelector.tsx     # Reusable compact (topbar) & cards (onboarding/settings) selector
```

## 3. Resolution Order & Synchronization

1. **Server-Side Initial Render (`RootLayout` & Server Pages)**:
   - Authenticated user pages pass `user.preferredLanguage` from `getUserSession()` into `getServerLanguage()`.
   - Public pages (`/login`, `/register`, `/verify-email`, `/reset-password`) read the `nd_lang` cookie (defaulting to `'en'`).
2. **Client Hydration (`UserShell`)**:
   - Immediately calls `hydrateFromUser()` with DB values (`preferredLanguage`, `aiLanguage`, `translationLanguage`) so preferences follow the authenticated user across browsers and devices.
3. **Live Switching**:
   - Updating the selector immediately updates React context, `<html lang="..." data-lang="...">`, `nd_lang` cookie, and `localStorage` without losing page state, scroll position, or chat history.
   - For authenticated users, it persists via `PATCH /api/user/preferences`, which atomically updates `user_profiles`, `user_preferences`, and active `reminders.language_code`.

## 4. Extensibility for Future Indic Languages

Adding Tamil (`ta`), Telugu (`te`), Bengali (`bn`), Gujarati (`gu`), Kannada (`kn`), or Malayalam (`ml`) requires:
1. Adding the code to `AppLanguage`, `SUPPORTED_LANGUAGES`, and `LANGUAGE_META`.
2. Adding one dictionary file matching `TranslationDictionary` (enforced by TypeScript at compile time).
3. Expanding the PostgreSQL `CHECK` constraints via a new additive migration.
