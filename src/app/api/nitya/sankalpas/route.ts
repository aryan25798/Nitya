import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { newId } from '@/lib/security/password';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

const CreateSankalpaSchema = z.object({
  title: z.string().min(2).max(160),
  targetDays: z.union([z.literal(11), z.literal(21), z.literal(40), z.literal(108)]).default(21),
  startedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  completedDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(365).optional(),
});

export async function GET(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const status = searchParams.get('status')?.trim();
  const { page, pageSize, offset } = parsePaginationParams(searchParams, {
    defaultPageSize: 20,
    maxPageSize: 100,
  });

  const conds = [`user_id = $1`];
  const params: unknown[] = [user.userId];
  if (status && status !== 'all') {
    params.push(status);
    conds.push(`status = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conds.push(`title ILIKE $${params.length}`);
  }

  const where = conds.join(' AND ');
  const db = getDb();

  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM sankalpas WHERE ${where}`,
    params
  );

  params.push(pageSize, offset);
  const res = await db.query(
    `SELECT id, title, target_days, completed_dates, started_date, status, created_at, updated_at
     FROM sankalpas
     WHERE ${where}
     ORDER BY created_at DESC, id ASC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json(
    buildPaginatedResponse({
      items: res.rows,
      total: Number(countRes.rows[0]?.count || 0),
      page,
      pageSize,
    }),
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}

export async function POST(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = CreateSankalpaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid Sankalpa payload' }, { status: 400 });
  }

  const db = getDb();
  const id = newId();
  const startedDate = parsed.data.startedDate ?? new Date().toISOString().slice(0, 10);
  const completedDates = parsed.data.completedDates ?? [];
  const status = completedDates.length >= parsed.data.targetDays ? 'completed' : 'active';

  const res = await db.query(
    `INSERT INTO sankalpas (id, user_id, title, target_days, completed_dates, started_date, status)
     VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7)
     RETURNING id, title, target_days, completed_dates, started_date, status, created_at, updated_at`,
    [id, user.userId, parsed.data.title.trim(), parsed.data.targetDays, JSON.stringify(completedDates), startedDate, status]
  );

  return NextResponse.json({ item: res.rows[0], ok: true }, { status: 201 });
}
