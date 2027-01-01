import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { isValidUuid } from '@/lib/security/sanitize';
import { requiredPermissionsForBulk } from '@/lib/bulk/engine';
import type { BulkTargetEntity } from '@/lib/bulk/types';
import { writeAuditLog } from '@/lib/audit/logger';

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin('bulk.execute');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid job identifier' }, { status: 400 });
  const db = getDb();
  const res = await db.query<{
    export_data: string | null;
    export_format: string | null;
    export_expires_at: string | null;
    target_entity: BulkTargetEntity;
  }>(
    'SELECT export_data, export_format, export_expires_at, target_entity FROM bulk_jobs WHERE id = $1 LIMIT 1',
    [id]
  );
  const job = res.rows[0];
  if (!job || !job.export_data) {
    return NextResponse.json({ error: 'Export artifact not found' }, { status: 404 });
  }
  for (const perm of requiredPermissionsForBulk('bulk_export', job.target_entity)) {
    const permAuth = await requireAdmin(perm);
    if (!permAuth.ok) return permAuth.response;
  }
  if (job.export_expires_at && new Date(job.export_expires_at).getTime() < Date.now()) {
    return NextResponse.json({ error: 'Export download has expired' }, { status: 410 });
  }

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'bulk.export.downloaded',
    targetEntity: job.target_entity,
    targetId: id,
    bulkJobId: id,
    result: 'success',
  });

  const format = job.export_format || 'csv';
  const body = format === 'xlsx' ? Buffer.from(job.export_data, 'base64') : job.export_data;
  const contentType =
    format === 'json'
      ? 'application/json; charset=utf-8'
      : format === 'xlsx'
      ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      : 'text/csv; charset=utf-8';

  return new Response(body, {
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="nityadham-${job.target_entity}-${id.slice(0, 8)}.${format}"`,
    },
  });
}
