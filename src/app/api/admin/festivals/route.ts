import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { newId } from '@/lib/security/password';
import { writeAuditLog } from '@/lib/audit/logger';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

const ALLOWED_SORTS = ['date_asc', 'date_desc', 'name_asc'] as const;

export async function GET(req: Request) {
  const auth = await requireAdmin('panchang.manage');
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const category = searchParams.get('category')?.trim();
  const status = searchParams.get('status')?.trim();
  const { page, pageSize, offset, sort } = parsePaginationParams(searchParams, {
    defaultPageSize: 20,
    maxPageSize: 100,
    allowedSorts: ALLOWED_SORTS,
    defaultSort: 'date_asc',
  });

  const conds = ['1 = 1'];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    conds.push(`(name ILIKE $${idx} OR slug ILIKE $${idx} OR deity ILIKE $${idx} OR tithi_name ILIKE $${idx})`);
  }
  if (category && category !== 'all') {
    params.push(category);
    conds.push(`category = $${params.length}`);
  }
  if (status && status !== 'all') {
    params.push(status);
    conds.push(`publication_status = $${params.length}`);
  }

  const orderBy =
    sort === 'date_desc'
      ? 'festival_date DESC, name ASC, id ASC'
      : sort === 'name_asc'
        ? 'name ASC, festival_date ASC, id ASC'
        : 'festival_date ASC, name ASC, id ASC';

  const where = conds.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM festivals WHERE ${where}`,
    params
  );

  params.push(pageSize, offset);
  const [festivals, overrides] = await Promise.all([
    db.query(
      `SELECT id, slug, name, festival_date, category, deity, tithi_name, description, publication_status, updated_at
       FROM festivals WHERE ${where} ORDER BY ${orderBy} LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    ),
    db.query(
      'SELECT id, record_date, city, tithi, nakshatra, is_admin_override FROM panchang_records ORDER BY record_date DESC LIMIT 20'
    ),
  ]);

  const paged = buildPaginatedResponse({
    items: festivals.rows,
    total: Number(countRes.rows[0]?.count || 0),
    page,
    pageSize,
  });

  return NextResponse.json({
    ...paged,
    festivals: paged.items,
    overrides: overrides.rows,
  });
}

const FestivalSchema = z.object({
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
  name: z.string().min(2),
  festivalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.enum(['festival', 'ekadashi', 'pradosh', 'sankashti', 'purnima', 'amavasya', 'vrat', 'jayanti']).default('festival'),
  deity: z.string().optional(),
  tithiName: z.string().optional(),
  description: z.string().min(2),
  publicationStatus: z.enum(['draft', 'published', 'archived']).default('published'),
});

const UpdateFestivalSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(2).optional(),
  festivalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  category: z.enum(['festival', 'ekadashi', 'pradosh', 'sankashti', 'purnima', 'amavasya', 'vrat', 'jayanti']).optional(),
  deity: z.string().nullable().optional(),
  tithiName: z.string().nullable().optional(),
  description: z.string().min(2).optional(),
  publicationStatus: z.enum(['draft', 'published', 'archived']).optional(),
});

export async function POST(req: Request) {
  const auth = await requireAdmin('panchang.manage');
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => null);
  const parsed = FestivalSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid festival payload' }, { status: 400 });

  const db = getDb();
  const dup = await db.query('SELECT id FROM festivals WHERE slug = $1 LIMIT 1', [parsed.data.slug]);
  if (dup.rows.length > 0) {
    return NextResponse.json({ error: 'A festival with this slug already exists' }, { status: 409 });
  }

  const id = newId();
  await db.query(
    `INSERT INTO festivals (id, slug, name, festival_date, category, deity, tithi_name, description, publication_status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [id, parsed.data.slug, parsed.data.name, parsed.data.festivalDate, parsed.data.category, parsed.data.deity ?? null, parsed.data.tithiName ?? null, parsed.data.description, parsed.data.publicationStatus]
  );

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'festival.create',
    targetEntity: 'festivals',
    targetId: id,
    result: 'success',
  });

  return NextResponse.json({ id, ok: true }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin('panchang.manage');
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => null);
  const parsed = UpdateFestivalSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid festival update payload' }, { status: 400 });

  const d = parsed.data;
  const db = getDb();
  const res = await db.query<{ id: string }>(
    `UPDATE festivals
     SET name = COALESCE($1, name),
         festival_date = COALESCE($2, festival_date),
         category = COALESCE($3, category),
         deity = CASE WHEN $4::boolean THEN $5 ELSE deity END,
         tithi_name = CASE WHEN $6::boolean THEN $7 ELSE tithi_name END,
         description = COALESCE($8, description),
         publication_status = COALESCE($9, publication_status),
         version = version + 1,
         updated_at = NOW()
     WHERE id = $10
     RETURNING id`,
    [
      d.name ?? null,
      d.festivalDate ?? null,
      d.category ?? null,
      d.deity !== undefined,
      d.deity ?? null,
      d.tithiName !== undefined,
      d.tithiName ?? null,
      d.description ?? null,
      d.publicationStatus ?? null,
      d.id,
    ]
  );
  if (!res.rows[0]) return NextResponse.json({ error: 'Festival not found' }, { status: 404 });

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'festival.update',
    targetEntity: 'festivals',
    targetId: d.id,
    result: 'success',
  });

  return NextResponse.json({ ok: true, id: d.id });
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin('panchang.manage');
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Festival id required' }, { status: 400 });
  const db = getDb();
  const res = await db.query<{ id: string }>('DELETE FROM festivals WHERE id = $1 RETURNING id', [id]);
  if (!res.rows[0]) return NextResponse.json({ error: 'Festival not found' }, { status: 404 });
  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'festival.delete',
    targetEntity: 'festivals',
    targetId: id,
    result: 'success',
  });
  return NextResponse.json({ ok: true });
}
