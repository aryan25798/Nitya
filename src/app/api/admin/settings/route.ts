import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { writeAuditLog } from '@/lib/audit/logger';

export async function GET() {
  const auth = await requireAdmin('settings.manage');
  if (!auth.ok) return auth.response;
  const db = getDb();
  const res = await db.query('SELECT key, value, category, description, updated_at FROM platform_settings ORDER BY category ASC, key ASC');
  return NextResponse.json({ items: res.rows });
}

const UpdateSchema = z.object({
  key: z.string().min(2).max(120),
  value: z.unknown(),
});

export async function PATCH(req: Request) {
  const auth = await requireAdmin('settings.manage');
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => null);
  const parsed = UpdateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid setting payload' }, { status: 400 });

  const db = getDb();
  await db.query(
    `UPDATE platform_settings SET value = $1::jsonb, updated_by_admin_id = $2, updated_at = NOW() WHERE key = $3`,
    [JSON.stringify(parsed.data.value), auth.admin.adminId, parsed.data.key]
  );

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'platform_settings.updated',
    targetEntity: 'platform_settings',
    targetId: parsed.data.key,
    result: 'success',
  });

  return NextResponse.json({ ok: true });
}
