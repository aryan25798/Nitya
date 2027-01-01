import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { slug } = await context.params;
  const db = getDb();

  const sRes = await db.query<{
    id: string;
    slug: string;
    title: string;
    subtitle: string | null;
    category: string;
    deity: string | null;
    original_language: string;
    primary_script: string;
    summary: string | null;
    copyright_info: string;
    verification_status: string;
    duration_minutes: number;
    content_version: number;
    updated_at: string;
    source_name: string | null;
    author_or_lineage: string | null;
    license_type: string | null;
  }>(
    `SELECT s.id, s.slug, s.title, s.subtitle, s.category, s.deity,
            s.original_language, s.primary_script, s.summary, s.copyright_info,
            s.verification_status, s.duration_minutes, s.content_version, s.updated_at,
            c.name AS source_name, c.author_or_lineage, c.license_type
     FROM scriptures s
     LEFT JOIN content_sources c ON c.id = s.source_id
     WHERE s.slug = $1 AND s.publication_status = 'published'
     LIMIT 1`,
    [slug]
  );

  const scripture = sRes.rows[0];
  if (!scripture) {
    return NextResponse.json({ error: 'Scripture not found' }, { status: 404 });
  }

  const versesRes = await db.query<{
    id: string;
    verse_number: number;
    section_title: string | null;
    original_text: string;
    meter: string | null;
    provenance: string;
  }>(
    `SELECT id, verse_number, section_title, original_text, meter, provenance
     FROM scripture_verses
     WHERE scripture_id = $1
     ORDER BY verse_number ASC`,
    [scripture.id]
  );

  const verseIds = versesRes.rows.map((v) => v.id);
  const translationsByVerse = new Map<string, Record<string, unknown>>();
  const translitByVerse = new Map<string, Record<string, string>>();

  if (verseIds.length > 0) {
    const trRes = await db.query<{
      verse_id: string;
      language_code: string;
      word_by_word: unknown;
      full_meaning: string;
      explanation: string | null;
      provenance: string;
    }>(
      `SELECT verse_id, language_code, word_by_word, full_meaning, explanation, provenance
       FROM translations WHERE verse_id = ANY($1::uuid[])`,
      [verseIds]
    );
    for (const t of trRes.rows) {
      const existing = translationsByVerse.get(t.verse_id) ?? {};
      existing[t.language_code] = {
        wordByWord: t.word_by_word,
        fullMeaning: t.full_meaning,
        explanation: t.explanation,
        provenance: t.provenance,
      };
      translationsByVerse.set(t.verse_id, existing);
    }

    const tlRes = await db.query<{
      verse_id: string;
      script_code: string;
      transliterated_text: string;
    }>(
      `SELECT verse_id, script_code, transliterated_text
       FROM transliterations WHERE verse_id = ANY($1::uuid[])`,
      [verseIds]
    );
    for (const tl of tlRes.rows) {
      const existing = translitByVerse.get(tl.verse_id) ?? {};
      existing[tl.script_code] = tl.transliterated_text;
      translitByVerse.set(tl.verse_id, existing);
    }
  }

  const audioRes = await db.query(
    `SELECT id, title, artist_or_reciter, audio_url, duration_seconds, license_type, attribution
     FROM audio_assets WHERE scripture_id = $1 AND is_active = TRUE`,
    [scripture.id]
  );

  return NextResponse.json({
    scripture: {
      ...scripture,
      verses: versesRes.rows.map((v) => ({
        ...v,
        translations: translationsByVerse.get(v.id) ?? {},
        transliterations: translitByVerse.get(v.id) ?? {},
      })),
      audioAssets: audioRes.rows,
    },
  });
}
