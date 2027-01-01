import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/security/rbac';
import { previewBulkOperation, requiredPermissionsForBulk } from '@/lib/bulk/engine';

const PreviewSchema = z.object({
  targetEntity: z.enum(['scriptures', 'users', 'festivals', 'puja_guides', 'playlists', 'routines']),
  operationType: z.enum([
    'bulk_create', 'bulk_update', 'bulk_delete', 'bulk_archive', 'bulk_restore',
    'bulk_publish', 'bulk_unpublish', 'bulk_category', 'bulk_status',
    'bulk_language', 'bulk_metadata', 'bulk_import', 'bulk_export',
  ]),
  selectionSpec: z.union([
    z.object({ mode: z.literal('ids'), ids: z.array(z.string().uuid()).max(10_000) }),
    z.object({
      mode: z.literal('filter'),
      filters: z.record(z.string(), z.string().max(200).optional()).default({}),
      excludeIds: z.array(z.string().uuid()).max(10_000).optional(),
    }),
  ]),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = PreviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid bulk preview request', details: parsed.error.flatten() }, { status: 400 });
  }
  const reqPerms = requiredPermissionsForBulk(parsed.data.operationType, parsed.data.targetEntity);
  for (const perm of reqPerms) {
    const auth = await requireAdmin(perm);
    if (!auth.ok) return auth.response;
  }
  const preview = await previewBulkOperation(parsed.data);
  return NextResponse.json({ preview });
}
