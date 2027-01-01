import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { newId } from '@/lib/security/password';
import { writeAuditLog } from '@/lib/audit/logger';

const CreateScriptureSchema = z.object({
  slug: z.string().min(2).max(120).regex(/^[a-z0-9-]+$/),
  title: z.string().min(2).max(200),
  subtitle: z.string().max(300).optional(),
  category: z.enum([
    'chalisa', 'stotram', 'suktam', 'aarti', 'mantra', 'upanishads',
    'bhagavad_gita', 'ramayana', 'mahabharata', 'vrat_katha', 'puja_vidhi',
    'festival', 'other',
  ]),
  deity: z.string().max(120).optional(),
  originalLanguage: z.string().min(2).max(60).default('Sanskrit'),
  primaryScript: z.string().default('Devanagari'),
  summary: z.string().max(2000).optional(),
  copyrightInfo: z.string().default('Public Domain / Traditional Heritage'),
  durationMinutes: z.number().int().min(1).max(300).default(5),
  isFeatured: z.boolean().default(false),
  verificationStatus: z.enum(['draft', 'pending_review', 'verified', 'published', 'archived', 'rejected']).default('draft'),
  publicationStatus: z.enum(['draft', 'published', 'archived']).default('draft'),
});

export async function GET(req: Request) {
  const auth = await requireAdmin('scriptures.read');
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const category = searchParams.get('category');
  const status = searchParams.get('status');
  const review = searchParams.get('review');
  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get('pageSize') || 20)));
  const offset = (page - 1) * pageSize;

  const conds = ['1 = 1'];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    conds.push(`(s.title ILIKE $${params.length} OR s.slug ILIKE $${params.length} OR s.deity ILIKE $${params.length})`);
  }
  if (category && category !== 'all') {
    params.push(category);
    conds.push(`s.category = $${params.length}`);
  }
  if (status && status !== 'all') {
    params.push(status);
    conds.push(`s.publication_status = $${params.length}`);
  }
  if (review === 'ai_assisted') {
    conds.push(
      `EXISTS (SELECT 1 FROM translations t JOIN scripture_verses v ON v.id = t.verse_id WHERE v.scripture_id = s.id AND t.provenance = 'ai_assisted')`
    );
  }

  const where = conds.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM scriptures s WHERE ${where}`, params);
  params.push(pageSize, offset);
  const rowsRes = await db.query(
    `SELECT s.id, s.slug, s.title, s.subtitle, s.category, s.deity, s.original_language,
            s.primary_script, s.summary, s.copyright_info, s.verification_status,
            s.publication_status, s.is_featured, s.duration_minutes, s.content_version,
            s.version, s.updated_at,
            (SELECT COUNT(*)::int FROM scripture_verses v WHERE v.scripture_id = s.id) AS verse_count,
            (SELECT COUNT(DISTINCT t.verse_id)::int FROM translations t JOIN scripture_verses v ON v.id = t.verse_id WHERE v.scripture_id = s.id AND t.language_code = 'en') AS trans_en,
            (SELECT COUNT(DISTINCT t.verse_id)::int FROM translations t JOIN scripture_verses v ON v.id = t.verse_id WHERE v.scripture_id = s.id AND t.language_code = 'hi') AS trans_hi,
            (SELECT COUNT(DISTINCT t.verse_id)::int FROM translations t JOIN scripture_verses v ON v.id = t.verse_id WHERE v.scripture_id = s.id AND t.language_code = 'hinglish') AS trans_hinglish,
            (SELECT COUNT(DISTINCT t.verse_id)::int FROM translations t JOIN scripture_verses v ON v.id = t.verse_id WHERE v.scripture_id = s.id AND t.language_code = 'sa') AS trans_sa,
            (SELECT COUNT(*)::int FROM translations t JOIN scripture_verses v ON v.id = t.verse_id WHERE v.scripture_id = s.id AND t.provenance = 'ai_assisted') AS ai_assisted_count
     FROM scriptures s
     WHERE ${where}
     ORDER BY s.updated_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json({
    items: rowsRes.rows,
    total: Number(countRes.rows[0]?.count || 0),
    page,
    pageSize,
  });
}

export async function POST(req: Request) {
  const auth = await requireAdmin('scriptures.create');
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = CreateScriptureSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid scripture data', details: parsed.error.flatten() }, { status: 400 });
  }

  const db = getDb();
  const id = newId();
  const dup = await db.query('SELECT id FROM scriptures WHERE slug = $1 LIMIT 1', [parsed.data.slug]);
  if (dup.rows.length > 0) {
    return NextResponse.json({ error: 'A scripture with this slug already exists' }, { status: 409 });
  }

  await db.query(
    `INSERT INTO scriptures (
      id, slug, title, subtitle, category, deity, original_language, primary_script,
      summary, copyright_info, duration_minutes, is_featured, verification_status,
      publication_status, created_by_admin_id
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
    [
      id,
      parsed.data.slug,
      parsed.data.title,
      parsed.data.subtitle ?? null,
      parsed.data.category,
      parsed.data.deity ?? null,
      parsed.data.originalLanguage,
      parsed.data.primaryScript,
      parsed.data.summary ?? null,
      parsed.data.copyrightInfo,
      parsed.data.durationMinutes,
      parsed.data.isFeatured,
      parsed.data.verificationStatus,
      parsed.data.publicationStatus,
      auth.admin.adminId,
    ]
  );

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'scripture.create',
    targetEntity: 'scriptures',
    targetId: id,
    result: 'success',
    metadata: { slug: parsed.data.slug, title: parsed.data.title },
  });

  return NextResponse.json({ id, ok: true }, { status: 201 });
}
