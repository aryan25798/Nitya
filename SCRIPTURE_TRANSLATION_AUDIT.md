# Scripture Translation Audit

## 1. Original Text vs Translation Integrity

NityaDham enforces strict separation between:
- **Original scripture text** (`scripture_verses.original_text`) — never overwritten by translations or AI outputs.
- **Original language & script** (`scriptures.original_language`, `scriptures.primary_script`).
- **Transliteration** (`transliterations`, e.g., `IAST`).
- **Sourced translations** (`translations`, keyed by `(verse_id, language_code)` with explicit `provenance`: `traditional_verified`, `editorial_reviewed`, or `ai_assisted`).

## 2. Honest Missing-Translation Handling

In `src/app/(user)/reader/[slug]/page.tsx`:
- Removed the previous silent fallback `v.translations?.[lang] || v.translations?.en`.
- Users can now choose any of the 4 modes (`en`, `hi`, `hinglish`, `sa`) directly in the Reader toolbar.
- When a verified translation does not exist for the selected language on a verse, the Reader displays a clear localized banner explaining that the verified translation is not yet available, offers one-click buttons to switch to **available verified languages**, and offers a clearly labeled **AI-Assisted Explanation** button that opens the Global Companion.

## 3. Superadmin Editorial Coverage

- `GET /api/admin/scriptures` now reports per-scripture translation counts: `trans_en`, `trans_hi`, `trans_hinglish`, and `trans_sa`.
- `/superadmin/scriptures` renders visual coverage badges (`EN`, `HI`, `HGL`, `SA`) distinguishing complete (green), partial (amber), and missing (muted) languages.
- `POST /api/admin/scriptures/[id]/verses` and the Verse Editorial Drawer allow authorized editors to upsert `meaningEn`, `meaningHi`, `meaningHinglish`, `meaningSa`, and `provenance`. AI-assisted entries never automatically promote `scriptures.verification_status` to `'verified'`.

## 4. Linguistic Review Requirement

Before marking `sa` (Sanskrit) or `hinglish` verse translations as `traditional_verified`, qualified human reviewers should validate grammar, sandhi, cultural precision, and script accuracy. Unreviewed verses remain honestly labeled as missing or `ai_assisted`.
