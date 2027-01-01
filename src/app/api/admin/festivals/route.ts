import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { newId } from '@/lib/security/password';
import { writeAuditLog } from '@/lib/audit/logger';

export async function GET() {
  const auth = await requireAdmin('panchang.manage');
  if (!auth.ok) return auth.response;
  const db = getDb();
  const [festivals, overrides] = await Promise.all([
    db.query('SELECT * FROM festivals ORDER BY festival_date ASC'),
    db.query('SELECT * FROM panchang_records ORDER BY record_date DESC LIMIT 30'),
  ]);
  return NextResponse.json({ festivals: festivals.rows, overrides: overrides.rows });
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

export async function POST(req: Request) {
  const auth = await requireAdmin('panchang.manage');
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => null);
  const parsed = FestivalSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid festival payload' }, { status: 400 });

  const db = getDb();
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

export async function DELETE(req: Request) {
  const auth = await requireAdmin('panchang.manage');
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Festival id required' }, { status: 400 });
  const db = getDb();
  await db.query('DELETE FROM festivals WHERE id = $1', [id]);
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
