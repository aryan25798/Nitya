# Privacy & Content Authenticity Audit

## Privacy & DPDP Act 2023 Readiness
- **Data Principal Export (`/api/auth/export`):** Updated in `FIND-AUDIT-002` to include `nityaEntries` and `sankalpas` alongside account, profile, preferences, playlists, routines, bookmarks, reading history, Japamala sessions/goals, reminders, and AI conversations/messages. Rate-limited and audit-logged.
- **Data Principal Erasure (`/api/auth/account`):** Updated in `FIND-AUDIT-001` to support Google OAuth users (confirm phrase) while keeping password verification mandatory for email/password accounts, and explicitly deletes `nitya_entries`, `sankalpas`, and all personal tables inside one atomic transaction. Writes anonymized UUID-only audit event.
- **Legal Review Required (`OPS-005`):** Qualified legal counsel must review the Privacy Notice, Terms, Grievance Officer details, and DPAs with OpenAI/Gemini/Supabase/Vercel/Resend. Code inspection alone does not guarantee legal compliance.

## Sacred Content Authenticity
- Original scripture text in `scripture_verses` and `archive` `nitya_entries` cannot be edited by users or AI (`403` enforced server-side).
- AI-composed prayers are ALWAYS stamped `verification_status = 'ai_composed'` and `is_user_created = true`.
- External public-domain fetches (allowlisted Wikisource/`sanskritdocuments.org`) are ALWAYS stamped `external_attributed` with source URL & license, never auto-promoted to `verified_scripture`.
- Newly drafted `sa`/`hinglish` translations remain `ai_assisted` pending human Sanskrit scholar review (`LIT-001`).
