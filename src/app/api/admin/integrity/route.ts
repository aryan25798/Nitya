import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/security/rbac';
import { writeAuditLog } from '@/lib/audit/logger';
import { repairOrphans, runOrphanDiagnostics } from '@/lib/integrity/orphan-diagnostics';

const RepairSchema = z.object({
  dryRun: z.boolean().default(true),
  actions: z
    .array(
      z.enum([
        'detach_deleted_nitya_slugs',
        'clean_broken_bookmarks',
        'clean_broken_reading_history',
        'clean_broken_playlist_items',
      ])
    )
    .min(1),
});

export async function GET() {
  const auth = await requireAdmin('scriptures.read');
  if (!auth.ok) return auth.response;
  const report = await runOrphanDiagnostics();
  return NextResponse.json(report, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(req: Request) {
  const auth = await requireAdmin('settings.manage');
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = RepairSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid integrity repair payload' }, { status: 400 });
  }

  const result = await repairOrphans(parsed.data);

  if (!parsed.data.dryRun) {
    await writeAuditLog({
      actorType: 'admin',
      actorId: auth.admin.adminId,
      actorEmail: auth.admin.email,
      action: 'integrity.repair',
      targetEntity: 'database',
      targetId: 'orphan_cleanup',
      result: 'success',
      metadata: { actions: parsed.data.actions, affected: result.affected },
    });
  }

  return NextResponse.json(result);
}
