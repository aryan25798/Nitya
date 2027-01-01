import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { newId } from '@/lib/security/password';
import { writeAuditLog } from '@/lib/audit/logger';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

const ALLOWED_SORTS = ['title_asc', 'duration_asc', 'duration_desc'] as const;

export async function GET(req: Request) {
  const auth = await requireAdmin('pujas.manage');
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const difficulty = searchParams.get('difficulty')?.trim();
  const status = searchParams.get('status')?.trim();
  const { page, pageSize, offset, sort } = parsePaginationParams(searchParams, {
    defaultPageSize: 20,
    maxPageSize: 100,
    allowedSorts: ALLOWED_SORTS,
    defaultSort: 'title_asc',
  });

  const conds = ['1 = 1'];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    conds.push(`(p.title ILIKE $${idx} OR p.slug ILIKE $${idx} OR p.deity ILIKE $${idx})`);
  }
  if (difficulty && difficulty !== 'all') {
    params.push(difficulty);
    conds.push(`p.difficulty = $${params.length}`);
  }
  if (status && status !== 'all') {
    params.push(status);
    conds.push(`p.publication_status = $${params.length}`);
  }

  const orderBy =
    sort === 'duration_asc'
      ? 'p.duration_minutes ASC, p.title ASC, p.id ASC'
      : sort === 'duration_desc'
        ? 'p.duration_minutes DESC, p.title ASC, p.id ASC'
        : 'p.title ASC, p.id ASC';

  const where = conds.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM puja_guides p WHERE ${where}`,
    params
  );

  // Grouped CTE replaces per-row step_count correlated subquery
  params.push(pageSize, offset);
  const res = await db.query(
    `WITH step_stats AS (
       SELECT puja_id, COUNT(*)::int AS step_count FROM puja_steps GROUP BY puja_id
     )
     SELECT p.id, p.slug, p.title, p.deity, p.duration_minutes, p.difficulty,
            p.overview, p.preparation, p.samagri, p.publication_status,
            COALESCE(ss.step_count, 0) AS step_count
     FROM puja_guides p
     LEFT JOIN step_stats ss ON ss.puja_id = p.id
     WHERE ${where}
     ORDER BY ${orderBy}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json(
    buildPaginatedResponse({
      items: res.rows,
      total: Number(countRes.rows[0]?.count || 0),
      page,
      pageSize,
    })
  );
}

const PujaSchema = z.object({
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
  title: z.string().min(2),
  deity: z.string().min(2),
  durationMinutes: z.number().int().min(5).max(360).default(30),
  difficulty: z.enum(['beginner', 'intermediate', 'traditional']).default('beginner'),
  overview: z.string().min(5),
  preparation: z.string().default('Clean the altar and prepare offerings.'),
  samagri: z.array(z.string()).default([]),
  publicationStatus: z.enum(['draft', 'published', 'archived']).default('published'),
});

const UpdatePujaSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(2).optional(),
  deity: z.string().min(2).optional(),
  durationMinutes: z.number().int().min(5).max(360).optional(),
  difficulty: z.enum(['beginner', 'intermediate', 'traditional']).optional(),
  overview: z.string().min(5).optional(),
  preparation: z.string().optional(),
  samagri: z.array(z.string()).optional(),
  publicationStatus: z.enum(['draft', 'published', 'archived']).optional(),
});

export async function POST(req: Request) {
  const auth = await requireAdmin('pujas.manage');
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => null);
  const parsed = PujaSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid puja payload' }, { status: 400 });

  const db = getDb();
  const dup = await db.query('SELECT id FROM puja_guides WHERE slug = $1 LIMIT 1', [parsed.data.slug]);
  if (dup.rows.length > 0) {
    return NextResponse.json({ error: 'A puja guide with this slug already exists' }, { status: 409 });
  }

  const id = newId();
  await db.query(
    `INSERT INTO puja_guides (id, slug, title, deity, duration_minutes, difficulty, overview, preparation, samagri, publication_status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10)`,
    [id, parsed.data.slug, parsed.data.title, parsed.data.deity, parsed.data.durationMinutes, parsed.data.difficulty, parsed.data.overview, parsed.data.preparation, JSON.stringify(parsed.data.samagri), parsed.data.publicationStatus]
  );

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'puja.create',
    targetEntity: 'puja_guides',
    targetId: id,
    result: 'success',
  });

  return NextResponse.json({ id, ok: true }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin('pujas.manage');
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => null);
  const parsed = UpdatePujaSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid puja update payload' }, { status: 400 });

  const d = parsed.data;
  const db = getDb();
  const res = await db.query<{ id: string }>(
    `UPDATE puja_guides
     SET title = COALESCE($1, title),
         deity = COALESCE($2, deity),
         duration_minutes = COALESCE($3, duration_minutes),
         difficulty = COALESCE($4, difficulty),
         overview = COALESCE($5, overview),
         preparation = COALESCE($6, preparation),
         samagri = CASE WHEN $7::boolean THEN $8::jsonb ELSE samagri END,
         publication_status = COALESCE($9, publication_status),
         version = version + 1,
         updated_at = NOW()
     WHERE id = $10
     RETURNING id`,
    [
      d.title ?? null,
      d.deity ?? null,
      d.durationMinutes ?? null,
      d.difficulty ?? null,
      d.overview ?? null,
      d.preparation ?? null,
      d.samagri !== undefined,
      JSON.stringify(d.samagri ?? []),
      d.publicationStatus ?? null,
      d.id,
    ]
  );
  if (!res.rows[0]) return NextResponse.json({ error: 'Puja guide not found' }, { status: 404 });

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'puja.update',
    targetEntity: 'puja_guides',
    targetId: d.id,
    result: 'success',
  });

  return NextResponse.json({ ok: true, id: d.id });
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin('pujas.manage');
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
  const db = getDb();
  const res = await db.query<{ id: string }>('DELETE FROM puja_guides WHERE id = $1 RETURNING id', [id]);
  if (!res.rows[0]) return NextResponse.json({ error: 'Puja guide not found' }, { status: 404 });
  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'puja.delete',
    targetEntity: 'puja_guides',
    targetId: id,
    result: 'success',
  });
  return NextResponse.json({ ok: true });
}
