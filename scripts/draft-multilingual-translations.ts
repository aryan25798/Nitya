/**
 * Generates ai_assisted Hinglish & Sanskrit (Sarala-Samskrita) meanings for every verse
 * missing those languages in `translations`, grounded strictly in verified original_text,
 * Hindi, and English meanings.
 *
 * SAFETY:
 * - NEVER overwrites scripture_verses.original_text.
 * - NEVER modifies existing traditional_verified or editorial_reviewed translations.
 * - Inserts strictly with provenance = 'ai_assisted' and ON CONFLICT DO NOTHING.
 * - Exports a UTF-8 BOM CSV review sheet for human Sanskrit scholar review.
 *
 * Run: npm run translations:draft
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadLocalEnv } from '../src/lib/db/load-env';
import { getDb } from '@/lib/db/client';
import { newId } from '@/lib/security/password';

interface VerseRow {
  verse_id: string;
  scripture_slug: string;
  scripture_title: string;
  verse_number: number;
  original_text: string;
  meaning_hi: string | null;
  meaning_en: string | null;
  has_hinglish: boolean;
  has_sa: boolean;
}

interface DraftItem {
  verse_id: string;
  hinglish: string;
  sa: string;
}

function escapeCsvCell(val: string | number | null | undefined): string {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

async function generateBatch(batch: VerseRow[]): Promise<DraftItem[]> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new Error('OPENAI_API_KEY is required in .env');
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  const inputPayload = batch.map((v) => ({
    verse_id: v.verse_id,
    scripture: v.scripture_title,
    verse_number: v.verse_number,
    original_text: v.original_text,
    verified_hindi: v.meaning_hi ?? '',
    verified_english: v.meaning_en ?? '',
  }));

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `You are a scholarly translator for a verified Hindu Digital Pooja Ghar.
For each input verse, produce TWO concise, faithful translations grounded strictly in the provided verified_hindi, verified_english, and original_text:
1. "hinglish": Warm, natural conversational Indian Hinglish in Roman script (easy to read, respectful devotional tone).
2. "sa": Concise, grammatically accurate Sarala-Samskrita Bhavartha (simple classical Sanskrit prose) in Devanagari script. STRICT RULE: Write genuine Sanskrit — DO NOT use Hindi verbs such as है, हैं, था, थी, रहा, रही, सकते, करें, होगा, किया, गया. Use proper Sanskrit forms like अस्ति, सन्ति, भवति, भवन्ति, करोति, कुर्वन्तु, स्मरणं, अर्पयति, लभते, इति भावः.

Return JSON in this exact shape:
{ "items": [ { "verse_id": "...", "hinglish": "...", "sa": "..." } ] }`,
        },
        {
          role: 'user',
          content: JSON.stringify({ verses: inputPayload }),
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }

  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = data.choices?.[0]?.message?.content || '{}';
  const parsed = JSON.parse(raw) as { items?: DraftItem[] };
  return Array.isArray(parsed.items) ? parsed.items : [];
}

async function main() {
  loadLocalEnv();
  const db = getDb();

  const versesRes = await db.query<VerseRow>(
    `SELECT v.id AS verse_id, s.slug AS scripture_slug, s.title AS scripture_title,
            v.verse_number, v.original_text,
            (SELECT t.full_meaning FROM translations t WHERE t.verse_id = v.id AND t.language_code = 'hi' LIMIT 1) AS meaning_hi,
            (SELECT t.full_meaning FROM translations t WHERE t.verse_id = v.id AND t.language_code = 'en' LIMIT 1) AS meaning_en,
            EXISTS(SELECT 1 FROM translations t WHERE t.verse_id = v.id AND t.language_code = 'hinglish') AS has_hinglish,
            EXISTS(SELECT 1 FROM translations t WHERE t.verse_id = v.id AND t.language_code = 'sa') AS has_sa
     FROM scripture_verses v
     JOIN scriptures s ON s.id = v.scripture_id
     ORDER BY s.slug ASC, v.verse_number ASC`
  );

  const missing = versesRes.rows.filter((r) => !r.has_hinglish || !r.has_sa);
  console.log(`[translations:draft] Total verses: ${versesRes.rows.length}, needing hinglish/sa drafts: ${missing.length}`);

  const BATCH_SIZE = 6;
  let insertedHinglish = 0;
  let insertedSa = 0;

  for (let i = 0; i < missing.length; i += BATCH_SIZE) {
    const batch = missing.slice(i, i + BATCH_SIZE);
    console.log(`[translations:draft] Processing batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(missing.length / BATCH_SIZE)} (${batch.length} verses)...`);
    const items = await generateBatch(batch);
    const byId = new Map(items.map((it) => [it.verse_id, it]));

    for (const v of batch) {
      const draft = byId.get(v.verse_id);
      if (!draft) continue;

      if (!v.has_hinglish && draft.hinglish?.trim()) {
        await db.query(
          `INSERT INTO translations (id, verse_id, language_code, full_meaning, provenance)
           VALUES ($1, $2, 'hinglish', $3, 'ai_assisted')
           ON CONFLICT (verse_id, language_code) DO NOTHING`,
          [newId(), v.verse_id, draft.hinglish.trim()]
        );
        insertedHinglish++;
      }

      if (!v.has_sa && draft.sa?.trim()) {
        await db.query(
          `INSERT INTO translations (id, verse_id, language_code, full_meaning, provenance)
           VALUES ($1, $2, 'sa', $3, 'ai_assisted')
           ON CONFLICT (verse_id, language_code) DO NOTHING`,
          [newId(), v.verse_id, draft.sa.trim()]
        );
        insertedSa++;
      }
    }
  }

  // Export clean UTF-8 BOM review CSV for human Sanskrit scholar review
  const reviewRes = await db.query<{
    scripture_slug: string;
    verse_number: number;
    original_text: string;
    verified_hi: string | null;
    verified_en: string | null;
    draft_hinglish: string | null;
    draft_sa: string | null;
    sa_provenance: string | null;
  }>(
    `SELECT s.slug AS scripture_slug, v.verse_number, v.original_text,
            (SELECT t.full_meaning FROM translations t WHERE t.verse_id = v.id AND t.language_code = 'hi' LIMIT 1) AS verified_hi,
            (SELECT t.full_meaning FROM translations t WHERE t.verse_id = v.id AND t.language_code = 'en' LIMIT 1) AS verified_en,
            (SELECT t.full_meaning FROM translations t WHERE t.verse_id = v.id AND t.language_code = 'hinglish' LIMIT 1) AS draft_hinglish,
            (SELECT t.full_meaning FROM translations t WHERE t.verse_id = v.id AND t.language_code = 'sa' LIMIT 1) AS draft_sa,
            (SELECT t.provenance FROM translations t WHERE t.verse_id = v.id AND t.language_code = 'sa' LIMIT 1) AS sa_provenance
     FROM scripture_verses v
     JOIN scriptures s ON s.id = v.scripture_id
     ORDER BY s.slug ASC, v.verse_number ASC`
  );

  const header = [
    'scripture_slug',
    'verse_number',
    'original_text',
    'verified_hi',
    'verified_en',
    'draft_hinglish',
    'draft_sa',
    'provenance',
    'scholar_review_status',
  ].join(',');

  const lines = reviewRes.rows.map((r) =>
    [
      escapeCsvCell(r.scripture_slug),
      escapeCsvCell(r.verse_number),
      escapeCsvCell(r.original_text),
      escapeCsvCell(r.verified_hi),
      escapeCsvCell(r.verified_en),
      escapeCsvCell(r.draft_hinglish),
      escapeCsvCell(r.draft_sa),
      escapeCsvCell(r.sa_provenance || 'ai_assisted'),
      escapeCsvCell(r.sa_provenance === 'traditional_verified' ? 'approved' : 'pending_human_review'),
    ].join(',')
  );

  const outDir = path.join(process.cwd(), 'docs', 'translation-review');
  fs.mkdirSync(outDir, { recursive: true });
  const csvPath = path.join(outDir, 'sa-hinglish-review-queue.csv');
  fs.writeFileSync(csvPath, '\uFEFF' + [header, ...lines].join('\r\n'), 'utf8');

  console.log(`[translations:draft] Done! Inserted hinglish=${insertedHinglish}, sa=${insertedSa}. Review CSV -> ${csvPath}`);
  await db.close();
}

main().catch((err) => {
  console.error('[translations:draft] Fatal:', err);
  process.exit(1);
});
