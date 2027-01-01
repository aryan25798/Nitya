import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { newId } from '@/lib/security/password';
import { parseRawImportData, validateScriptureImportRows } from '@/lib/bulk/parsers';
import { createBulkJob, processBulkJob } from '@/lib/bulk/engine';

const ImportSchema = z.object({
  mode: z.enum(['validate', 'commit']),
  format: z.enum(['csv', 'json', 'xlsx']),
  content: z.string().min(1),
  columnMapping: z.record(z.string(), z.string()).default({}),
  chunkSize: z.number().int().min(1).max(250).default(50),
  idempotencyKey: z.string().optional(),
});

export async function POST(req: Request) {
  const auth = await requireAdmin('bulk.execute');
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = ImportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid import request', details: parsed.error.flatten() }, { status: 400 });
  }

  let headers: string[] = [];
  let rows: Record<string, unknown>[] = [];
  try {
    const res = parseRawImportData(parsed.data.format, parsed.data.content);
    headers = res.headers;
    rows = res.rows;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to parse import file' },
      { status: 400 }
    );
  }

  const db = getDb();
  const slugRes = await db.query<{ slug: string }>('SELECT slug FROM scriptures');
  const existingSlugs = new Set(slugRes.rows.map((r) => r.slug.toLowerCase()));

  const validation = validateScriptureImportRows(
    headers,
    rows,
    parsed.data.columnMapping,
    existingSlugs,
    parsed.data.format
  );

  if (parsed.data.mode === 'validate') {
    return NextResponse.json({ validation });
  }

  if (validation.validRows.length === 0) {
    return NextResponse.json(
      { error: 'No valid non-duplicate rows to import', validation },
      { status: 400 }
    );
  }

  const { job } = await createBulkJob({
    idempotencyKey: parsed.data.idempotencyKey || newId(),
    operationType: 'bulk_import',
    targetEntity: 'scriptures',
    adminId: auth.admin.adminId,
    adminEmail: auth.admin.email,
    selectionSpec: { mode: 'ids', ids: [] },
    chunkSize: parsed.data.chunkSize,
    importItems: validation.validRows.map((r) => r.mapped),
  });

  const processed = await processBulkJob(job.id);
  return NextResponse.json({ job: processed, validation }, { status: 201 });
}
