import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { newId } from '@/lib/security/password';
import { writeAuditLog } from '@/lib/audit/logger';

const VerseSchema = z.object({
  verseNumber: z.number().int().min(1),
  sectionTitle: z.string().optional(),
  originalText: z.string().min(1),
  iast: z.string().optional(),
  meaningEn: z.string().optional(),
  meaningHi: z.string().optional(),
  meaningHinglish: z.string().optional(),
  meaningSa: z.string().optional(),
  provenance: z.enum(['traditional_verified', 'editorial_reviewed', 'ai_assisted']).default('editorial_reviewed'),
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin('scriptures.update');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = VerseSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid verse payload' }, { status: 400 });

  const db = getDb();
  const verseId = newId();
  await db.transaction(async (tx) => {
    const res = await tx.query<{ id: string }>(
      `INSERT INTO scripture_verses (id, scripture_id, verse_number, section_title, original_text, provenance)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (scripture_id, verse_number) DO UPDATE SET
         section_title = EXCLUDED.section_title,
         original_text = EXCLUDED.original_text,
         provenance = EXCLUDED.provenance,
         version = scripture_verses.version + 1,
         updated_at = NOW()
       RETURNING id`,
      [verseId, id, parsed.data.verseNumber, parsed.data.sectionTitle ?? null, parsed.data.originalText, parsed.data.provenance]
    );
    const actualVerseId = res.rows[0]!.id;
    if (parsed.data.iast) {
      await tx.query(
        `INSERT INTO transliterations (id, verse_id, script_code, transliterated_text, standard)
         VALUES ($1,$2,'IAST',$3,'IAST')
         ON CONFLICT (verse_id, script_code) DO UPDATE SET transliterated_text = EXCLUDED.transliterated_text, updated_at = NOW()`,
        [newId(), actualVerseId, parsed.data.iast]
      );
    }
    const upserts: Array<[string, string | undefined]> = [
      ['en', parsed.data.meaningEn],
      ['hi', parsed.data.meaningHi],
      ['hinglish', parsed.data.meaningHinglish],
      ['sa', parsed.data.meaningSa],
    ];
    for (const [langCode, meaningText] of upserts) {
      if (meaningText && meaningText.trim()) {
        await tx.query(
          `INSERT INTO translations (id, verse_id, language_code, full_meaning, provenance)
           VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (verse_id, language_code) DO UPDATE SET full_meaning = EXCLUDED.full_meaning, provenance = EXCLUDED.provenance, updated_at = NOW()`,
          [newId(), actualVerseId, langCode, meaningText.trim(), parsed.data.provenance]
        );
      }
    }
  });

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'scripture.verse_upsert',
    targetEntity: 'scripture_verses',
    targetId: id,
    result: 'success',
    metadata: { verseNumber: parsed.data.verseNumber },
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
