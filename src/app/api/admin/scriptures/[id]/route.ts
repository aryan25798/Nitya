import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { newId } from '@/lib/security/password';
import { writeAuditLog } from '@/lib/audit/logger';
import { isValidUuid } from '@/lib/security/sanitize';

const UpdateSchema = z.object({
  title: z.string().min(2).max(200).optional(),
  subtitle: z.string().max(300).nullable().optional(),
  category: z.enum([
    'chalisa', 'stotram', 'suktam', 'aarti', 'mantra', 'upanishads',
    'bhagavad_gita', 'ramayana', 'mahabharata', 'vrat_katha', 'puja_vidhi',
    'festival', 'other',
  ]).optional(),
  deity: z.string().max(120).nullable().optional(),
  originalLanguage: z.string().max(60).optional(),
  summary: z.string().max(2000).nullable().optional(),
  copyrightInfo: z.string().optional(),
  isFeatured: z.boolean().optional(),
  verificationStatus: z.enum(['draft', 'pending_review', 'verified', 'published', 'archived', 'rejected']).optional(),
  publicationStatus: z.enum(['draft', 'published', 'archived']).optional(),
  expectedVersion: z.number().int().min(1),
});

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin('scriptures.read');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid scripture identifier' }, { status: 400 });
  const db = getDb();
  const sRes = await db.query('SELECT * FROM scriptures WHERE id = $1 LIMIT 1', [id]);
  if (!sRes.rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const vRes = await db.query(
    'SELECT * FROM scripture_verses WHERE scripture_id = $1 ORDER BY verse_number ASC',
    [id]
  );
  return NextResponse.json({ scripture: sRes.rows[0], verses: vRes.rows });
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin('scriptures.update');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid scripture identifier' }, { status: 400 });

  const body = await req.json().catch(() => null);
  const parsed = UpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid update payload', details: parsed.error.flatten() }, { status: 400 });
  }

  // Changing publication status requires scriptures.publish permission
  if (parsed.data.publicationStatus || parsed.data.verificationStatus === 'published') {
    const pubAuth = await requireAdmin('scriptures.publish');
    if (!pubAuth.ok) return pubAuth.response;
  }

  const db = getDb();
  const curRes = await db.query<{ version: number; content_version: number; verification_status: string }>(
    'SELECT * FROM scriptures WHERE id = $1 LIMIT 1',
    [id]
  );
  const cur = curRes.rows[0];
  if (!cur) return NextResponse.json({ error: 'Scripture not found' }, { status: 404 });

  // Optimistic Locking check
  if (cur.version !== parsed.data.expectedVersion) {
    await writeAuditLog({
      actorType: 'admin',
      actorId: auth.admin.adminId,
      actorEmail: auth.admin.email,
      action: 'scripture.update_conflict',
      targetEntity: 'scriptures',
      targetId: id,
      result: 'conflict',
      metadata: { expectedVersion: parsed.data.expectedVersion, actualVersion: cur.version },
    });
    return NextResponse.json(
      {
        error: 'Optimistic lock conflict: this scripture was modified by another administrator. Please reload before saving.',
        expectedVersion: parsed.data.expectedVersion,
        currentVersion: cur.version,
      },
      { status: 409 }
    );
  }

  await db.transaction(async (tx) => {
    // Snapshot prior version into scripture_versions
    await tx.query(
      `INSERT INTO scripture_versions (id, scripture_id, version_number, snapshot, change_summary, changed_by_admin_id)
       VALUES ($1,$2,$3,$4::jsonb,$5,$6)
       ON CONFLICT (scripture_id, version_number) DO NOTHING`,
      [newId(), id, cur.version, JSON.stringify(cur), 'Admin edit snapshot', auth.admin.adminId]
    );

    await tx.query(
      `UPDATE scriptures SET
         title = COALESCE($1, title),
         subtitle = COALESCE($2, subtitle),
         category = COALESCE($3, category),
         deity = COALESCE($4, deity),
         original_language = COALESCE($5, original_language),
         summary = COALESCE($6, summary),
         copyright_info = COALESCE($7, copyright_info),
         is_featured = COALESCE($8, is_featured),
         verification_status = COALESCE($9, verification_status),
         publication_status = COALESCE($10, publication_status),
         content_version = content_version + 1,
         version = version + 1,
         updated_at = NOW()
       WHERE id = $11 AND version = $12`,
      [
        parsed.data.title ?? null,
        parsed.data.subtitle === undefined ? null : parsed.data.subtitle,
        parsed.data.category ?? null,
        parsed.data.deity === undefined ? null : parsed.data.deity,
        parsed.data.originalLanguage ?? null,
        parsed.data.summary === undefined ? null : parsed.data.summary,
        parsed.data.copyrightInfo ?? null,
        parsed.data.isFeatured ?? null,
        parsed.data.verificationStatus ?? null,
        parsed.data.publicationStatus ?? null,
        id,
        parsed.data.expectedVersion,
      ]
    );

    if (parsed.data.verificationStatus && parsed.data.verificationStatus !== cur.verification_status) {
      await tx.query(
        `INSERT INTO content_verification_records (id, scripture_id, previous_status, new_status, reviewer_admin_id, notes)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [newId(), id, cur.verification_status, parsed.data.verificationStatus, auth.admin.adminId, 'Updated via Superadmin']
      );
    }
  });

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'scripture.update',
    targetEntity: 'scriptures',
    targetId: id,
    result: 'success',
    metadata: { newVersion: cur.version + 1 },
  });

  return NextResponse.json({ ok: true, version: cur.version + 1 });
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin('scriptures.delete');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid scripture identifier' }, { status: 400 });

  const db = getDb();
  const existing = await db.query<{ id: string; slug: string; title: string }>(
    'SELECT id, slug, title FROM scriptures WHERE id = $1 LIMIT 1',
    [id]
  );
  const target = existing.rows[0];
  if (!target) return NextResponse.json({ error: 'Scripture not found' }, { status: 404 });

  let preservedNityaSnapshots = 0;
  await db.transaction(async (tx) => {
    // Preserve user Personal Nitya snapshots while detaching the deleted canonical slug
    const detached = await tx.query<{ id: string }>(
      `UPDATE nitya_entries SET scripture_slug = NULL, updated_at = NOW()
       WHERE scripture_slug = $1
       RETURNING id`,
      [target.slug]
    );
    preservedNityaSnapshots = detached.rows.length;

    await tx.query('DELETE FROM scriptures WHERE id = $1', [id]);
  });

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'scripture.delete',
    targetEntity: 'scriptures',
    targetId: id,
    result: 'success',
    metadata: { slug: target.slug, title: target.title, preservedNityaSnapshots },
  });
  return NextResponse.json({ ok: true, deletedId: id, preservedNityaSnapshots });
}
