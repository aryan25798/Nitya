# Scripture Translation Audit

## 1. Original Text vs Translation Integrity

NityaDham enforces strict separation between:
- **Original scripture text** (`scripture_verses.original_text`) — never overwritten by translations or AI outputs.
- **Original language & script** (`scriptures.original_language`, `scriptures.primary_script`).
- **Transliteration** (`transliterations`, e.g., `IAST`).
- **Sourced translations** (`translations`, keyed by `(verse_id, language_code)` with explicit `provenance`: `traditional_verified`, `editorial_reviewed`, or `ai_assisted`).

## 2. Live Supabase Translation Coverage (All 57 Verses)

Drafted via `npm run translations:draft` (`scripts/draft-multilingual-translations.ts`) using OpenAI strictly grounded in each verse's verified `original_text`, `hi`, and `en` meanings — with `ON CONFLICT DO NOTHING` so zero existing verified rows were touched:

| Language | Count | Provenance |
| --- | ---: | --- |
| `en` | **57 / 57** | `traditional_verified` |
| `hi` | **57 / 57** | `traditional_verified` |
| `hinglish` | **57 / 57** | `ai_assisted` (clearly badged in Reader, awaiting editorial review) |
| `sa` | **57 / 57** | `ai_assisted` (clearly badged in Reader, awaiting Sanskrit scholar review) |

- **Human Review CSV Export**: `docs/translation-review/sa-hinglish-review-queue.csv` (UTF-8 BOM, formula-injection neutralized, includes original text, verified `hi`/`en`, draft `hinglish`/`sa`, and review status column).

## 3. Superadmin AI-Assisted Review Queue

- `GET /api/admin/scriptures` reports `trans_en`, `trans_hi`, `trans_hinglish`, `trans_sa`, and `ai_assisted_count` per scripture, and supports `?review=ai_assisted`.
- `GET`/`PATCH /api/admin/scriptures/[id]/translations` lets authorized editors inspect draft translations side-by-side with the verified original text and promote individual rows to `editorial_reviewed` or `traditional_verified` (fully audited via `translation.review_updated`).
- `/superadmin/scriptures` displays an **AI Review Queue** filter toggle, per-row `Review (N)` button, and side-by-side approval modal.
- AI-assisted entries **never** automatically promote `scriptures.verification_status` to `'verified'`.
