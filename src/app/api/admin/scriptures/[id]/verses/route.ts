import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { newId } from '@/lib/security/password';
import { writeAuditLog } from '@/lib/audit/logger';
import { isValidUuid } from '@/lib/security/sanitize';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin('scriptures.read');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid scripture identifier' }, { status: 400 });
  }
  const db = getDb();
  const versesRes = await db.query<{
    id: string;
    verse_number: number;
    section_title: string | null;
    original_text: string;
    provenance: string;
    iast: string | null;
  }>(
    `SELECT v.id, v.verse_number, v.section_title, v.original_text, v.provenance,
            (SELECT tl.transliterated_text FROM transliterations tl WHERE tl.verse_id = v.id LIMIT 1) AS iast
     FROM scripture_verses v
     WHERE v.scripture_id = $1
     ORDER BY v.verse_number ASC`,
    [id]
  );

  const verseIds = versesRes.rows.map((v) => v.id);
  const transMap = new Map<string, Record<string, string>>();
  if (verseIds.length > 0) {
    const trRes = await db.query<{ verse_id: string; language_code: string; full_meaning: string }>(
      `SELECT verse_id, language_code, full_meaning
       FROM translations
       WHERE verse_id = ANY($1::uuid[])`,
      [verseIds]
    );
    for (const r of trRes.rows) {
      const m = transMap.get(r.verse_id) ?? {};
      m[r.language_code] = r.full_meaning;
      transMap.set(r.verse_id, m);
    }
  }

  return NextResponse.json({
    items: versesRes.rows.map((v) => ({
      ...v,
      meanings: transMap.get(v.id) ?? {},
    })),
  });
}

const UpsertVerseSchema = z.object({
  verseNumber: z.number().int().min(1).max(10000),
  sectionTitle: z.string().max(160).optional(),
  originalText: z.string().min(1).max(20000),
  iast: z.string().max(20000).optional(),
  meaningEn: z.string().max(20000).optional(),
  meaningHi: z.string().max(20000).optional(),
  meaningHinglish: z.string().max(20000).optional(),
  meaningSa: z.string().max(20000).optional(),
  provenance: z.enum(['traditional_verified', 'editorial_reviewed', 'ai_assisted']).default('editorial_reviewed'),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin('scriptures.update');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid scripture identifier' }, { status: 400 });
  }
  const body = await req.json().catch(() => null);
  const parsed = UpsertVerseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid verse payload', details: parsed.error.flatten() }, { status: 400 });
  }

  const db = getDb();
  const parentCheck = await db.query<{ id: string }>('SELECT id FROM scriptures WHERE id = $1 LIMIT 1', [id]);
  if (!parentCheck.rows[0]) {
    return NextResponse.json({ error: 'Parent scripture not found' }, { status: 404 });
  }

  // Atomic transaction ensures verse + transliteration + all 4 translations commit together
  let verseId = '';
  await db.transaction(async (tx) => {
    const vRes = await tx.query<{ id: string }>(
      `INSERT INTO scripture_verses (id, scripture_id, verse_number, section_title, original_text, provenance)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (scripture_id, verse_number) DO UPDATE SET
         section_title = EXCLUDED.section_title,
         original_text = EXCLUDED.original_text,
         provenance = EXCLUDED.provenance,
         version = scripture_verses.version + 1,
         updated_at = NOW()
       RETURNING id`,
      [
        newId(),
        id,
        parsed.data.verseNumber,
        parsed.data.sectionTitle?.trim() || null,
        parsed.data.originalText,
        parsed.data.provenance,
      ]
    );
    verseId = vRes.rows[0]!.id;

    if (parsed.data.iast?.trim()) {
      await tx.query(
        `INSERT INTO transliterations (id, verse_id, script_code, transliterated_text, standard, is_verified)
         VALUES ($1,$2,'latin_iast',$3,'IAST',TRUE)
         ON CONFLICT (verse_id, script_code) DO UPDATE SET
           transliterated_text = EXCLUDED.transliterated_text, updated_at = NOW()`,
        [newId(), verseId, parsed.data.iast.trim()]
      );
    }

    const trEntries: Array<[string, string | undefined]> = [
      ['en', parsed.data.meaningEn],
      ['hi', parsed.data.meaningHi],
      ['hinglish', parsed.data.meaningHinglish],
      ['sa', parsed.data.meaningSa],
    ];
    for (const [langCode, meaningText] of trEntries) {
      if (!meaningText?.trim()) continue;
      await tx.query(
        `INSERT INTO translations (id, verse_id, language_code, full_meaning, provenance)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (verse_id, language_code) DO UPDATE SET
           full_meaning = EXCLUDED.full_meaning, provenance = EXCLUDED.provenance, updated_at = NOW()`,
        [newId(), verseId, langCode, meaningText.trim(), parsed.data.provenance]
      );
    }
  });

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'scripture.verse_upsert',
    targetEntity: 'scripture_verses',
    targetId: verseId,
    result: 'success',
    metadata: { scriptureId: id, verseNumber: parsed.data.verseNumber },
  });

  return NextResponse.json({ ok: true, verseId });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin('scriptures.update');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid scripture identifier' }, { status: 400 });
  }
  const verseId = new URL(req.url).searchParams.get('verseId');
  if (!verseId || !isValidUuid(verseId)) {
    return NextResponse.json({ error: 'Valid verseId query parameter required' }, { status: 400 });
  }

  const db = getDb();
  const res = await db.query<{ id: string }>(
    `DELETE FROM scripture_verses WHERE id = $1 AND scripture_id = $2 RETURNING id`,
    [verseId, id]
  );
  if (!res.rows[0]) {
    return NextResponse.json({ error: 'Verse not found' }, { status: 404 });
  }

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'scripture.verse_delete',
    targetEntity: 'scripture_verses',
    targetId: verseId,
    result: 'success',
    metadata: { scriptureId: id },
  });

  return NextResponse.json({ ok: true, removedId: verseId });
}
