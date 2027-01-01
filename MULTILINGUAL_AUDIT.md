# Multilingual Audit (`hi`, `hinglish`, `en`, `sa`)

- **Complete Dictionary Coverage:** All four dictionaries (`en.ts`, `hi.ts`, `hinglish.ts`, `sa.ts`) include UI strings plus the new `pagination`, `search`, and `crud` keys.
- **Separation of Concerns:** UI language (`preferred_language`), AI response language (`ai_language`), and scripture translation language (`translation_language`) are stored and configurable independently (`0005` migration + `/api/user/preferences`).
- **Search Normalization:** `normalizeMultilingualQuery()` handles Hindi Devanagari, Sanskrit Devanagari, Hinglish, and English queries including alternate scripture names (`Durga Saptashati / Devi Mahatmya / Chandi Path`).
- **Verified E2E:** `tests/e2e/multilingual.spec.ts` (3/3 passed) and `tests/integration/multilingual.test.ts` (8/8 passed) verified switching all 4 modes on `/login`, authenticated search, honest missing-translation banner (no silent English fallback), AI Companion responses, and Superadmin translation coverage UI.
- **Remaining Content Limitation (`LIT-001`):** Newly authored `sa` and `hinglish` translations require human Sanskrit scholar review before promoting from `ai_assisted` to `traditional_verified`.
