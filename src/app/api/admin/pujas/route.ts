import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { newId } from '@/lib/security/password';
import { writeAuditLog } from '@/lib/audit/logger';

export async function GET() {
  const auth = await requireAdmin('pujas.manage');
  if (!auth.ok) return auth.response;
  const db = getDb();
  const res = await db.query(
    `SELECT p.*, (SELECT COUNT(*)::int FROM puja_steps s WHERE s.puja_id = p.id) AS step_count
     FROM puja_guides p ORDER BY p.title ASC`
  );
  return NextResponse.json({ items: res.rows });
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

export async function POST(req: Request) {
  const auth = await requireAdmin('pujas.manage');
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => null);
  const parsed = PujaSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid puja payload' }, { status: 400 });

  const db = getDb();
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

export async function DELETE(req: Request) {
  const auth = await requireAdmin('pujas.manage');
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
  const db = getDb();
  await db.query('DELETE FROM puja_guides WHERE id = $1', [id]);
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
