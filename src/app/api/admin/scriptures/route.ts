import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { newId } from '@/lib/security/password';
import { writeAuditLog } from '@/lib/audit/logger';
import { normalizeMultilingualQuery } from '@/lib/i18n/search';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

const ALLOWED_SORTS = ['updated_desc', 'title_asc', 'title_desc', 'verses_desc', 'status_asc'] as const;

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
  const { page, pageSize, offset, sort } = parsePaginationParams(searchParams, {
    defaultPageSize: 20,
    maxPageSize: 100,
    allowedSorts: ALLOWED_SORTS,
    defaultSort: 'updated_desc',
  });

  const conds = ['1 = 1'];
  const params: unknown[] = [];

  if (q) {
    const nq = normalizeMultilingualQuery(q);
    if (nq.terms.length > 0) {
      const orParts: string[] = [];
      for (const term of nq.terms) {
        params.push(`%${term}%`);
        const idx = params.length;
        orParts.push(`(s.title ILIKE $${idx} OR s.slug ILIKE $${idx} OR s.deity ILIKE $${idx} OR s.search_aliases::text ILIKE $${idx})`);
      }
      conds.push(`(${orParts.join(' OR ')})`);
    }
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

  const orderBy =
    sort === 'title_asc'
      ? 's.title ASC, s.id ASC'
      : sort === 'title_desc'
        ? 's.title DESC, s.id ASC'
        : sort === 'verses_desc'
          ? 'COALESCE(vs.verse_count, 0) DESC, s.title ASC, s.id ASC'
          : sort === 'status_asc'
            ? 's.publication_status ASC, s.title ASC, s.id ASC'
            : 's.updated_at DESC, s.id ASC';

  const where = conds.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM scriptures s WHERE ${where}`, params);

  // Pre-aggregated CTEs replace 6 correlated subqueries per scripture row
  params.push(pageSize, offset);
  const rowsRes = await db.query(
    `WITH verse_stats AS (
       SELECT scripture_id, COUNT(*)::int AS verse_count
       FROM scripture_verses
       GROUP BY scripture_id
     ),
     trans_stats AS (
       SELECT v.scripture_id,
              COUNT(DISTINCT CASE WHEN t.language_code = 'en' THEN t.verse_id END)::int AS trans_en,
              COUNT(DISTINCT CASE WHEN t.language_code = 'hi' THEN t.verse_id END)::int AS trans_hi,
              COUNT(DISTINCT CASE WHEN t.language_code = 'hinglish' THEN t.verse_id END)::int AS trans_hinglish,
              COUNT(DISTINCT CASE WHEN t.language_code = 'sa' THEN t.verse_id END)::int AS trans_sa,
              COUNT(CASE WHEN t.provenance = 'ai_assisted' THEN 1 END)::int AS ai_assisted_count
       FROM translations t
       JOIN scripture_verses v ON v.id = t.verse_id
       GROUP BY v.scripture_id
     )
     SELECT s.id, s.slug, s.title, s.subtitle, s.category, s.deity, s.original_language,
            s.primary_script, s.summary, s.copyright_info, s.verification_status,
            s.publication_status, s.is_featured, s.duration_minutes, s.content_version,
            s.version, s.updated_at,
            COALESCE(vs.verse_count, 0) AS verse_count,
            COALESCE(ts.trans_en, 0) AS trans_en,
            COALESCE(ts.trans_hi, 0) AS trans_hi,
            COALESCE(ts.trans_hinglish, 0) AS trans_hinglish,
            COALESCE(ts.trans_sa, 0) AS trans_sa,
            COALESCE(ts.ai_assisted_count, 0) AS ai_assisted_count
     FROM scriptures s
     LEFT JOIN verse_stats vs ON vs.scripture_id = s.id
     LEFT JOIN trans_stats ts ON ts.scripture_id = s.id
     WHERE ${where}
     ORDER BY ${orderBy}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json(
    buildPaginatedResponse({
      items: rowsRes.rows,
      total: Number(countRes.rows[0]?.count || 0),
      page,
      pageSize,
    })
  );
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
