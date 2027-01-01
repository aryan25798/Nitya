import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { serializeExport, type ExportFormat } from '@/lib/bulk/exporter';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin('bulk.execute');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: 'Invalid job identifier' }, { status: 400 });
  }
  const { searchParams } = new URL(req.url);
  const format = (searchParams.get('format') || 'json') as ExportFormat;

  const db = getDb();
  const res = await db.query<Record<string, unknown>>(
    `SELECT id, target_record_id, error_code, error_message, is_retryable, created_at
     FROM bulk_job_failures WHERE job_id = $1 ORDER BY created_at DESC`,
    [id]
  );

  if (searchParams.get('download') === 'true') {
    const out = serializeExport(res.rows, format);
    return new Response(out.data, {
      headers: {
        'Content-Type': out.contentType,
        'Content-Disposition': `attachment; filename="bulk-failures-${id.slice(0, 8)}.${out.extension}"`,
      },
    });
  }

  return NextResponse.json({ items: res.rows });
}
