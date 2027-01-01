import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { writeAuditLog } from '@/lib/audit/logger';

const ReviewUpdateSchema = z.object({
  translationId: z.string().uuid(),
  fullMeaning: z.string().min(1).max(4000).optional(),
  provenance: z.enum(['ai_assisted', 'editorial_reviewed', 'traditional_verified']),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin('scriptures.read');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const onlyAi = searchParams.get('provenance') === 'ai_assisted';

  const db = getDb();
  const res = await db.query(
    `SELECT t.id AS translation_id, v.verse_number, v.section_title, v.original_text,
            t.language_code, t.full_meaning, t.provenance, t.updated_at
     FROM translations t
     JOIN scripture_verses v ON v.id = t.verse_id
     WHERE v.scripture_id = $1 ${onlyAi ? "AND t.provenance = 'ai_assisted'" : ''}
     ORDER BY v.verse_number ASC, t.language_code ASC`,
    [id]
  );

  return NextResponse.json({ items: res.rows }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin('scriptures.update');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = ReviewUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid translation review update' }, { status: 400 });
  }

  const db = getDb();
  const res = await db.query<{ id: string; language_code: string; provenance: string }>(
    `UPDATE translations t
     SET full_meaning = COALESCE($1, t.full_meaning),
         provenance = $2,
         updated_at = NOW()
     FROM scripture_verses v
     WHERE t.id = $3 AND t.verse_id = v.id AND v.scripture_id = $4
     RETURNING t.id, t.language_code, t.provenance`,
    [parsed.data.fullMeaning?.trim() ?? null, parsed.data.provenance, parsed.data.translationId, id]
  );

  if (!res.rows[0]) {
    return NextResponse.json({ error: 'Translation not found for this scripture' }, { status: 404 });
  }

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'translation.review_updated',
    targetEntity: 'translations',
    targetId: parsed.data.translationId,
    result: 'success',
    metadata: {
      scriptureId: id,
      languageCode: res.rows[0].language_code,
      provenance: res.rows[0].provenance,
    },
  });

  return NextResponse.json({ ok: true, translation: res.rows[0] });
}
