import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { processBulkJob, requiredPermissionsForBulk, retryFailedBulkItems } from '@/lib/bulk/engine';
import { isValidUuid } from '@/lib/security/sanitize';
import type { BulkOperationType, BulkTargetEntity } from '@/lib/bulk/types';
import { writeAuditLog } from '@/lib/audit/logger';

const ActionSchema = z.object({
  action: z.enum(['pause', 'resume', 'cancel', 'retry_failures', 'approve']),
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin('bulk.execute');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid job identifier' }, { status: 400 });
  const body = await req.json().catch(() => null);
  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid job action' }, { status: 400 });

  const db = getDb();
  const jobRes = await db.query<{
    id: string;
    initiated_by_admin_id: string | null;
    status: string;
    operation_type: BulkOperationType;
    target_entity: BulkTargetEntity;
  }>(
    'SELECT id, initiated_by_admin_id, status, operation_type, target_entity FROM bulk_jobs WHERE id = $1 LIMIT 1',
    [id]
  );
  const job = jobRes.rows[0];
  if (!job) return NextResponse.json({ error: 'Bulk job not found' }, { status: 404 });

  // Verify entity & operation-specific permissions (including bulk.delete on destructive approvals)
  for (const perm of requiredPermissionsForBulk(job.operation_type, job.target_entity)) {
    const permAuth = await requireAdmin(perm);
    if (!permAuth.ok) return permAuth.response;
  }

  if (parsed.data.action === 'pause') {
    await db.query(`UPDATE bulk_jobs SET status = 'paused', updated_at = NOW() WHERE id = $1`, [id]);
  } else if (parsed.data.action === 'cancel') {
    await db.query(`UPDATE bulk_jobs SET status = 'cancelled', completed_at = NOW(), updated_at = NOW() WHERE id = $1`, [id]);
  } else if (parsed.data.action === 'approve') {
    if (job.initiated_by_admin_id === auth.admin.adminId) {
      return NextResponse.json({ error: 'Dual approval requires a different administrator than the initiator.' }, { status: 403 });
    }
    await db.query(
      `UPDATE bulk_jobs SET approved_by_admin_id = $1, status = 'pending', updated_at = NOW() WHERE id = $2`,
      [auth.admin.adminId, id]
    );
    await processBulkJob(id);
  } else if (parsed.data.action === 'retry_failures') {
    await retryFailedBulkItems(id);
    await processBulkJob(id);
  } else if (parsed.data.action === 'resume') {
    await db.query(`UPDATE bulk_jobs SET status = 'pending', updated_at = NOW() WHERE id = $1`, [id]);
    await processBulkJob(id);
  }

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: `bulk.job.${parsed.data.action}`,
    targetEntity: 'bulk_jobs',
    targetId: id,
    bulkJobId: id,
    result: 'success',
  });

  const updated = await db.query('SELECT * FROM bulk_jobs WHERE id = $1 LIMIT 1', [id]);
  return NextResponse.json({ job: updated.rows[0] });
}
