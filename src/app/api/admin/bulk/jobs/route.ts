import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { newId } from '@/lib/security/password';
import { createBulkJob, processBulkJob, requiredPermissionsForBulk } from '@/lib/bulk/engine';
import { buildPaginatedResponse, parsePaginationParams } from '@/lib/db/pagination';

export async function GET(req: Request) {
  const auth = await requireAdmin('bulk.execute');
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status')?.trim();
  const entity = searchParams.get('entity')?.trim();
  const { page, pageSize, offset } = parsePaginationParams(searchParams, {
    defaultPageSize: 20,
    maxPageSize: 100,
  });

  const conds = ['1 = 1'];
  const params: unknown[] = [];
  if (status && status !== 'all') {
    params.push(status);
    conds.push(`j.status = $${params.length}`);
  }
  if (entity && entity !== 'all') {
    params.push(entity);
    conds.push(`j.target_entity = $${params.length}`);
  }

  const where = conds.join(' AND ');
  const db = getDb();
  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM bulk_jobs j WHERE ${where}`,
    params
  );

  params.push(pageSize, offset);
  const res = await db.query(
    `SELECT j.id, j.idempotency_key, j.operation_type, j.target_entity, j.requires_approval,
            j.status, j.chunk_size, j.total_count, j.processed_count, j.succeeded_count,
            j.failed_count, j.skipped_count, j.last_checkpoint_offset, j.export_format,
            j.export_expires_at, j.error_summary, j.started_at, j.completed_at, j.created_at,
            a.email AS initiated_by_email
     FROM bulk_jobs j
     LEFT JOIN admin_users a ON a.id = j.initiated_by_admin_id
     WHERE ${where}
     ORDER BY j.created_at DESC, j.id ASC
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

const CreateJobSchema = z.object({
  idempotencyKey: z.string().min(4).max(160).optional(),
  operationType: z.enum([
    'bulk_create', 'bulk_update', 'bulk_delete', 'bulk_archive', 'bulk_restore',
    'bulk_publish', 'bulk_unpublish', 'bulk_category', 'bulk_status',
    'bulk_language', 'bulk_metadata', 'bulk_import', 'bulk_export',
  ]),
  targetEntity: z.enum(['scriptures', 'users', 'festivals', 'puja_guides', 'playlists', 'routines']),
  selectionSpec: z.union([
    z.object({ mode: z.literal('ids'), ids: z.array(z.string().uuid()).max(10_000) }),
    z.object({
      mode: z.literal('filter'),
      filters: z.record(z.string(), z.string().max(200).optional()).default({}),
      excludeIds: z.array(z.string().uuid()).max(10_000).optional(),
    }),
  ]),
  payload: z.record(z.string(), z.unknown()).optional(),
  chunkSize: z.number().int().min(1).max(500).optional(),
  exportFormat: z.enum(['csv', 'json', 'xlsx']).optional(),
  runImmediately: z.boolean().default(true),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = CreateJobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid bulk job payload', details: parsed.error.flatten() }, { status: 400 });
  }

  const reqPerms = requiredPermissionsForBulk(parsed.data.operationType, parsed.data.targetEntity);
  let lastAdmin: { adminId: string; email: string } | null = null;
  for (const perm of reqPerms) {
    const auth = await requireAdmin(perm);
    if (!auth.ok) return auth.response;
    lastAdmin = { adminId: auth.admin.adminId, email: auth.admin.email };
  }
  const admin = lastAdmin!;

  const { job, deduplicated } = await createBulkJob({
    idempotencyKey: parsed.data.idempotencyKey || newId(),
    operationType: parsed.data.operationType,
    targetEntity: parsed.data.targetEntity,
    adminId: admin.adminId,
    adminEmail: admin.email,
    selectionSpec: parsed.data.selectionSpec,
    payload: parsed.data.payload,
    chunkSize: parsed.data.chunkSize,
    exportFormat: parsed.data.exportFormat,
  });

  if (parsed.data.runImmediately && !deduplicated && job.status === 'pending') {
    const processed = await processBulkJob(job.id);
    return NextResponse.json({ job: processed, deduplicated }, { status: 201 });
  }

  return NextResponse.json({ job, deduplicated }, { status: deduplicated ? 200 : 201 });
}
