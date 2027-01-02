import { getDb } from '@/lib/db/client';
import { newId } from '@/lib/security/password';
import { checkAdminPermissionLive, type PermissionCode } from '@/lib/security/rbac';
import { writeAuditLog } from '@/lib/audit/logger';
import { serializeExport, type ExportFormat } from './exporter';
import type {
  BulkJobRow,
  BulkOperationType,
  BulkPreviewResult,
  BulkSelectionSpec,
  BulkTargetEntity,
} from './types';

export function requiredPermissionsForBulk(
  op: BulkOperationType,
  entity: BulkTargetEntity
): PermissionCode[] {
  const perms: PermissionCode[] = [op === 'bulk_delete' ? 'bulk.delete' : 'bulk.execute'];

  if (entity === 'users') {
    if (op === 'bulk_export') perms.push('users.export');
    else if (op === 'bulk_status') perms.push('users.suspend');
    else if (op === 'bulk_delete') perms.push('users.delete');
    else if (op === 'bulk_update' || op === 'bulk_metadata') perms.push('users.update');
    else perms.push('users.read');
  } else if (entity === 'scriptures') {
    if (op === 'bulk_publish' || op === 'bulk_unpublish' || op === 'bulk_archive' || op === 'bulk_restore') {
      perms.push('scriptures.publish');
    } else if (op === 'bulk_delete') perms.push('scriptures.delete');
    else if (op === 'bulk_import' || op === 'bulk_create') perms.push('scriptures.create');
    else if (op === 'bulk_export') perms.push('scriptures.read');
    else perms.push('scriptures.update');
  } else if (entity === 'festivals') {
    perms.push('panchang.manage');
  } else if (entity === 'puja_guides') {
    perms.push('pujas.manage');
  } else if (entity === 'playlists' || entity === 'routines') {
    perms.push(op === 'bulk_export' ? 'playlists.read' : 'playlists.update');
  }

  return Array.from(new Set(perms));
}

function safeExportColumnsFor(entity: BulkTargetEntity): string {
  switch (entity) {
    case 'users':
      return 'id, email, status, email_verified, last_login_at, created_at, updated_at';
    case 'scriptures':
      return 'id, slug, title, subtitle, category, deity, original_language, summary, copyright_info, verification_status, publication_status, version, content_version, is_featured, created_at, updated_at';
    case 'festivals':
      return 'id, slug, name, category, festival_date, tithi_name, description, publication_status, created_at, updated_at';
    case 'puja_guides':
      return 'id, slug, title, deity, duration_minutes, difficulty, overview, publication_status, created_at, updated_at';
    case 'playlists':
      return 'id, user_id, name, description, collection_type, is_favourite, created_at, updated_at';
    case 'routines':
      return 'id, user_id, name, schedule_type, scheduled_time, is_active, created_at, updated_at';
  }
}

function buildWhereClause(
  entity: BulkTargetEntity,
  spec: BulkSelectionSpec
): { where: string; params: unknown[] } {
  if (spec.mode === 'ids') {
    if (!spec.ids || spec.ids.length === 0) return { where: '1 = 0', params: [] };
    return { where: 'id = ANY($1::uuid[])', params: [spec.ids] };
  }

  const conds: string[] = ['1 = 1'];
  const params: unknown[] = [];
  const f = spec.filters || {};

  if (f.search) {
    params.push(`%${f.search}%`);
    if (entity === 'users') {
      conds.push(`email ILIKE $${params.length}`);
    } else if (entity === 'scriptures' || entity === 'puja_guides') {
      conds.push(`(title ILIKE $${params.length} OR slug ILIKE $${params.length})`);
    } else {
      conds.push(`name ILIKE $${params.length}`);
    }
  }
  if (f.category && (entity === 'scriptures' || entity === 'festivals')) {
    params.push(f.category);
    conds.push(`category = $${params.length}`);
  }
  if (f.publicationStatus && (entity === 'scriptures' || entity === 'festivals' || entity === 'puja_guides')) {
    params.push(f.publicationStatus);
    conds.push(`publication_status = $${params.length}`);
  }
  if (f.verificationStatus && entity === 'scriptures') {
    params.push(f.verificationStatus);
    conds.push(`verification_status = $${params.length}`);
  }
  if (f.language && entity === 'scriptures') {
    params.push(f.language);
    conds.push(`original_language = $${params.length}`);
  }
  if (f.status && entity === 'users') {
    params.push(f.status);
    conds.push(`status = $${params.length}`);
  }
  if (spec.excludeIds && spec.excludeIds.length > 0) {
    params.push(spec.excludeIds);
    conds.push(`NOT (id = ANY($${params.length}::uuid[]))`);
  }

  return { where: conds.join(' AND '), params };
}

function tableNameFor(entity: BulkTargetEntity): string {
  switch (entity) {
    case 'scriptures': return 'scriptures';
    case 'users': return 'users';
    case 'festivals': return 'festivals';
    case 'puja_guides': return 'puja_guides';
    case 'playlists': return 'playlists';
    case 'routines': return 'routines';
  }
}

export async function getDualApprovalThreshold(): Promise<number> {
  const db = getDb();
  const res = await db.query<{ value: unknown }>(
    `SELECT value FROM platform_settings WHERE key = 'bulk.dual_approval_threshold' LIMIT 1`
  );
  const val = Number(res.rows[0]?.value);
  return Number.isFinite(val) && val > 0 ? val : 500;
}

export async function previewBulkOperation(input: {
  targetEntity: BulkTargetEntity;
  operationType: BulkOperationType;
  selectionSpec: BulkSelectionSpec;
}): Promise<BulkPreviewResult> {
  const db = getDb();
  const table = tableNameFor(input.targetEntity);
  const { where, params } = buildWhereClause(input.targetEntity, input.selectionSpec);

  const countRes = await db.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM ${table} WHERE ${where}`,
    params
  );
  const affectedCount = Number(countRes.rows[0]?.count || 0);

  const labelCol = input.targetEntity === 'users' ? 'email' : input.targetEntity === 'scriptures' || input.targetEntity === 'puja_guides' ? 'title' : 'name';
  const statusCol = input.targetEntity === 'users' ? 'status' : input.targetEntity === 'playlists' || input.targetEntity === 'routines' ? 'NULL' : 'publication_status';

  const sampleRes = await db.query<{ id: string; label: string; current_status: string | null }>(
    `SELECT id, ${labelCol} AS label, ${statusCol} AS current_status FROM ${table} WHERE ${where} LIMIT 10`,
    params
  );

  const threshold = await getDualApprovalThreshold();
  const isDestructive = input.operationType === 'bulk_delete';
  const warnings: string[] = [];

  if (affectedCount === 0) {
    warnings.push('No records match the current selection.');
  }
  if (isDestructive && affectedCount > 0) {
    warnings.push('Bulk delete is permanent and cannot be undone. Export a backup before proceeding.');
  }
  if (isDestructive && affectedCount >= threshold) {
    warnings.push(`Exceeds dual-approval threshold (${threshold}). A second administrator must approve before execution.`);
  }

  return {
    targetEntity: input.targetEntity,
    operationType: input.operationType,
    affectedCount,
    invalidCount: 0,
    warnings,
    sampleRecords: sampleRes.rows.map((r) => ({
      id: r.id,
      label: r.label,
      currentStatus: r.current_status ?? undefined,
    })),
    requiresStrongConfirmation: isDestructive && affectedCount >= 10,
    requiresDualApproval: isDestructive && affectedCount >= threshold,
  };
}

export async function createBulkJob(input: {
  idempotencyKey: string;
  operationType: BulkOperationType;
  targetEntity: BulkTargetEntity;
  adminId: string;
  adminEmail: string;
  selectionSpec: BulkSelectionSpec;
  payload?: Record<string, unknown>;
  chunkSize?: number;
  importItems?: Array<Record<string, unknown>>;
  exportFormat?: ExportFormat;
}): Promise<{ job: BulkJobRow; deduplicated: boolean }> {
  const db = getDb();

  // Idempotency check — never duplicate a submitted job
  const existing = await db.query<BulkJobRow>(
    'SELECT * FROM bulk_jobs WHERE idempotency_key = $1 LIMIT 1',
    [input.idempotencyKey]
  );
  if (existing.rows[0]) {
    return { job: existing.rows[0], deduplicated: true };
  }

  const chunkSize = Math.min(500, Math.max(1, input.chunkSize ?? 50));
  const jobId = newId();
  let targetIds: string[] = [];

  if (input.operationType === 'bulk_import' || input.operationType === 'bulk_create') {
    const items = input.importItems ?? [];
    targetIds = items.map((_, idx) => String(idx));
  } else {
    const table = tableNameFor(input.targetEntity);
    const { where, params } = buildWhereClause(input.targetEntity, input.selectionSpec);
    const idRes = await db.query<{ id: string }>(`SELECT id FROM ${table} WHERE ${where} ORDER BY id ASC`, params);
    targetIds = idRes.rows.map((r) => r.id);
  }

  const threshold = await getDualApprovalThreshold();
  const requiresApproval = input.operationType === 'bulk_delete' && targetIds.length >= threshold;
  const initialStatus = requiresApproval ? 'awaiting_approval' : 'pending';

  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO bulk_jobs (
        id, idempotency_key, operation_type, target_entity, initiated_by_admin_id,
        requires_approval, status, chunk_size, total_count, selection_spec, payload, export_format
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12)`,
      [
        jobId,
        input.idempotencyKey,
        input.operationType,
        input.targetEntity,
        input.adminId,
        requiresApproval,
        initialStatus,
        chunkSize,
        targetIds.length,
        JSON.stringify(input.selectionSpec),
        JSON.stringify(input.payload ?? {}),
        input.exportFormat ?? null,
      ]
    );

    // Batch insert bulk_job_items (500 rows per query for high performance up to 10k+ records)
    const isImport = input.operationType === 'bulk_import' || input.operationType === 'bulk_create';
    const batchSize = 500;
    for (let offset = 0; offset < targetIds.length; offset += batchSize) {
      const slice = targetIds.slice(offset, offset + batchSize);
      const valuesSql: string[] = [];
      const params: unknown[] = [];
      slice.forEach((tid, localIdx) => {
        const idx = offset + localIdx;
        const base = params.length;
        const payloadObj = isImport ? (input.importItems?.[idx] ?? null) : null;
        valuesSql.push(`($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}::jsonb, 'pending')`);
        params.push(newId(), jobId, idx, isImport ? null : tid, payloadObj ? JSON.stringify(payloadObj) : null);
      });
      await tx.query(
        `INSERT INTO bulk_job_items (id, job_id, item_index, target_record_id, input_payload, status)
         VALUES ${valuesSql.join(', ')}`,
        params
      );
    }
  });

  await writeAuditLog({
    actorType: 'admin',
    actorId: input.adminId,
    actorEmail: input.adminEmail,
    action: `bulk.${input.operationType}.created`,
    targetEntity: input.targetEntity,
    targetId: jobId,
    bulkJobId: jobId,
    result: 'success',
    metadata: { totalCount: targetIds.length, chunkSize, requiresApproval },
  });

  const jobRes = await db.query<BulkJobRow>('SELECT * FROM bulk_jobs WHERE id = $1 LIMIT 1', [jobId]);
  return { job: jobRes.rows[0]!, deduplicated: false };
}

export async function processBulkJob(
  jobId: string,
  options: { maxChunks?: number; simulateFailIndexes?: Set<number> } = {}
): Promise<BulkJobRow> {
  const db = getDb();
  const jobRes = await db.query<BulkJobRow>('SELECT * FROM bulk_jobs WHERE id = $1 LIMIT 1', [jobId]);
  const job = jobRes.rows[0];
  if (!job) throw new Error(`Bulk job not found: ${jobId}`);

  if (job.status === 'awaiting_approval') {
    return job;
  }
  if (job.status === 'completed' || job.status === 'cancelled') {
    return job;
  }

  // Handle bulk_export with explicit safe column projection (never SELECT *)
  if (job.operation_type === 'bulk_export') {
    const table = tableNameFor(job.target_entity);
    const cols = safeExportColumnsFor(job.target_entity);
    const { where, params } = buildWhereClause(job.target_entity, job.selection_spec);
    const rowsRes = await db.query<Record<string, unknown>>(`SELECT ${cols} FROM ${table} WHERE ${where}`, params);
    const format = (job.export_format || 'csv') as ExportFormat;
    const exported = serializeExport(rowsRes.rows, format);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    await db.query(
      `UPDATE bulk_jobs
       SET status = 'completed', processed_count = $1, succeeded_count = $1,
           export_data = $2, export_format = $3, export_expires_at = $4,
           started_at = COALESCE(started_at, NOW()), completed_at = NOW(), updated_at = NOW()
       WHERE id = $5`,
      [rowsRes.rows.length, exported.data, format, expiresAt, jobId]
    );
    const doneRes = await db.query<BulkJobRow>('SELECT * FROM bulk_jobs WHERE id = $1', [jobId]);
    return doneRes.rows[0]!;
  }

  await db.query(
    `UPDATE bulk_jobs SET status = 'running', started_at = COALESCE(started_at, NOW()), updated_at = NOW() WHERE id = $1`,
    [jobId]
  );

  const reqPerms = requiredPermissionsForBulk(job.operation_type, job.target_entity);
  const table = tableNameFor(job.target_entity);
  const chunkSize = Math.max(1, job.chunk_size || 50);
  let chunksRun = 0;

  while (true) {
    if (options.maxChunks !== undefined && chunksRun >= options.maxChunks) {
      await db.query(`UPDATE bulk_jobs SET status = 'paused', updated_at = NOW() WHERE id = $1`, [jobId]);
      break;
    }

    // Check cancellation / pause state live before every chunk
    const statusCheck = await db.query<{ status: string; initiated_by_admin_id: string | null }>(
      'SELECT status, initiated_by_admin_id FROM bulk_jobs WHERE id = $1',
      [jobId]
    );
    const curStatus = statusCheck.rows[0]?.status;
    if (curStatus === 'paused' || curStatus === 'cancelled') {
      break;
    }
    if (curStatus === 'cancelling') {
      await db.query(`UPDATE bulk_jobs SET status = 'cancelled', completed_at = NOW(), updated_at = NOW() WHERE id = $1`, [jobId]);
      break;
    }

    // Live RBAC permission re-verification before every chunk (both bulk + entity permissions!)
    const initiator = statusCheck.rows[0]?.initiated_by_admin_id;
    if (initiator) {
      let missingPerm: PermissionCode | null = null;
      for (const perm of reqPerms) {
        const stillAllowed = await checkAdminPermissionLive(initiator, perm);
        if (!stillAllowed) {
          missingPerm = perm;
          break;
        }
      }
      if (missingPerm) {
        await db.query(
          `UPDATE bulk_jobs SET status = 'failed', error_summary = $1, completed_at = NOW(), updated_at = NOW() WHERE id = $2`,
          [`Permission '${missingPerm}' was revoked during execution`, jobId]
        );
        await writeAuditLog({
          actorType: 'system',
          actorId: initiator,
          action: 'bulk.job.aborted_permission_revoked',
          targetEntity: job.target_entity,
          targetId: jobId,
          bulkJobId: jobId,
          result: 'denied',
          reason: `Initiator lost permission ${missingPerm} mid-execution`,
        });
        break;
      }
    }

    // Fetch next pending chunk
    const itemsRes = await db.query<{
      id: string;
      item_index: number;
      target_record_id: string | null;
      input_payload: Record<string, unknown> | null;
      attempt_count: number;
    }>(
      `SELECT id, item_index, target_record_id, input_payload, attempt_count
       FROM bulk_job_items
       WHERE job_id = $1 AND status = 'pending'
       ORDER BY item_index ASC
       LIMIT $2`,
      [jobId, chunkSize]
    );

    if (itemsRes.rows.length === 0) break;

    let lastOffset = job.last_checkpoint_offset;
    const canFastBatchImport =
      (job.operation_type === 'bulk_import' || job.operation_type === 'bulk_create') &&
      job.target_entity === 'scriptures' &&
      !options.simulateFailIndexes &&
      itemsRes.rows.every((it) => {
        const p = it.input_payload ?? {};
        return !p.original_text && !Array.isArray(p.verses);
      });

    if (canFastBatchImport) {
      const validItems = itemsRes.rows.filter((it) => {
        const p = it.input_payload ?? {};
        return Boolean(String(p.slug || '').trim() && String(p.title || '').trim());
      });
      if (validItems.length === itemsRes.rows.length) {
        try {
          const valsSql: string[] = [];
          const params: unknown[] = [];
          for (const it of validItems) {
            const p = it.input_payload ?? {};
            const base = params.length;
            valsSql.push(
              `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}, $${base + 10})`
            );
            params.push(
              newId(),
              String(p.slug || '').trim().toLowerCase(),
              String(p.title || '').trim(),
              p.subtitle ?? null,
              String(p.category || 'other'),
              p.deity ?? null,
              String(p.original_language || 'Sanskrit'),
              p.summary ?? null,
              String(p.verification_status || 'draft'),
              String(p.publication_status || 'draft')
            );
          }
          const insRes = await db.query<{ slug: string }>(
            `INSERT INTO scriptures (id, slug, title, subtitle, category, deity, original_language, summary, verification_status, publication_status)
             VALUES ${valsSql.join(', ')}
             ON CONFLICT (slug) DO NOTHING
             RETURNING slug`,
            params
          );
          const insertedSlugs = new Set(insRes.rows.map((r) => r.slug.toLowerCase()));
          const succeededIds: string[] = [];
          const skippedIds: string[] = [];
          for (const it of validItems) {
            const slug = String((it.input_payload ?? {}).slug || '').trim().toLowerCase();
            if (insertedSlugs.has(slug)) succeededIds.push(it.id);
            else skippedIds.push(it.id);
          }
          if (succeededIds.length > 0) {
            await db.query(
              `UPDATE bulk_job_items SET status = 'succeeded', attempt_count = attempt_count + 1, error_message = NULL, processed_at = NOW()
               WHERE id = ANY($1::uuid[])`,
              [succeededIds]
            );
          }
          if (skippedIds.length > 0) {
            await db.query(
              `UPDATE bulk_job_items SET status = 'skipped', attempt_count = attempt_count + 1, error_message = 'Duplicate slug', processed_at = NOW()
               WHERE id = ANY($1::uuid[])`,
              [skippedIds]
            );
          }
          lastOffset = validItems[validItems.length - 1]!.item_index + 1;
          // Recompute checkpoint and move to next chunk
          await db.query(
            `UPDATE bulk_jobs SET
               processed_count = (SELECT COUNT(*)::int FROM bulk_job_items WHERE job_id = $1 AND status <> 'pending'),
               succeeded_count = (SELECT COUNT(*)::int FROM bulk_job_items WHERE job_id = $1 AND status = 'succeeded'),
               failed_count = (SELECT COUNT(*)::int FROM bulk_job_items WHERE job_id = $1 AND status = 'failed'),
               skipped_count = (SELECT COUNT(*)::int FROM bulk_job_items WHERE job_id = $1 AND status = 'skipped'),
               last_checkpoint_offset = $2,
               updated_at = NOW()
             WHERE id = $1`,
            [jobId, lastOffset]
          );
          chunksRun += 1;
          continue;
        } catch {
          // Fall back to per-row processing below so individual errors are isolated precisely
        }
      }
    }

    for (const item of itemsRes.rows) {
      lastOffset = item.item_index + 1;
      try {
        if (options.simulateFailIndexes?.has(item.item_index)) {
          throw new Error('Simulated transient failure on item');
        }

        if (job.operation_type === 'bulk_import' || job.operation_type === 'bulk_create') {
          const p = item.input_payload ?? {};
          const slug = String(p.slug || '').trim().toLowerCase();
          const title = String(p.title || '').trim();
          if (!slug || !title) {
            throw new Error('Missing required fields: slug and title');
          }
          if (job.target_entity === 'scriptures') {
            const cat = String(p.category || 'other');
            const lang = String(p.original_language || 'Sanskrit');
            const pubStatus = String(p.publication_status || 'draft');
            const verifStatus = String(p.verification_status || (pubStatus === 'published' ? 'published' : 'draft'));
            const copyrightInfo = String(p.copyright_info || 'Public Domain / Traditional Heritage');
            const durationMinutes = Number.isFinite(Number(p.duration_minutes)) ? Number(p.duration_minutes) : 5;
            const scriptureId = newId();
            let inserted = false;

            await db.transaction(async (tx) => {
              const ins = await tx.query<{ id: string }>(
                `INSERT INTO scriptures (id, slug, title, subtitle, category, deity, original_language, summary, copyright_info, duration_minutes, verification_status, publication_status)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
                 ON CONFLICT (slug) DO NOTHING
                 RETURNING id`,
                [scriptureId, slug, title, p.subtitle ?? null, cat, p.deity ?? null, lang, p.summary ?? null, copyrightInfo, durationMinutes, verifStatus, pubStatus]
              );
              if (!ins.rows[0]) return;
              inserted = true;

              const versesArr = Array.isArray(p.verses)
                ? (p.verses as Array<Record<string, unknown>>)
                : p.original_text
                  ? [
                      {
                        verseNumber: 1,
                        originalText: String(p.original_text),
                        iast: p.transliteration ? String(p.transliteration) : undefined,
                        meaningEn: p.meaning_en ? String(p.meaning_en) : undefined,
                        meaningHi: p.meaning_hi ? String(p.meaning_hi) : undefined,
                        meaningHinglish: p.meaning_hinglish ? String(p.meaning_hinglish) : undefined,
                        meaningSa: p.meaning_sa ? String(p.meaning_sa) : undefined,
                      },
                    ]
                  : [];

              for (let vi = 0; vi < versesArr.length; vi++) {
                const v = versesArr[vi]!;
                const vText = String(v.originalText || v.original_text || '').trim();
                if (!vText) continue;
                const vId = newId();
                const vNum = Number.isInteger(v.verseNumber) ? Number(v.verseNumber) : vi + 1;
                await tx.query(
                  `INSERT INTO scripture_verses (id, scripture_id, verse_number, section_title, original_text, provenance)
                   VALUES ($1,$2,$3,$4,$5,'editorial_reviewed')`,
                  [vId, scriptureId, vNum, v.sectionTitle ? String(v.sectionTitle) : null, vText]
                );
                const iast = v.iast ? String(v.iast).trim() : '';
                if (iast) {
                  await tx.query(
                    `INSERT INTO transliterations (id, verse_id, script_code, transliterated_text, standard, is_verified)
                     VALUES ($1,$2,'latin_iast',$3,'IAST',TRUE)`,
                    [newId(), vId, iast]
                  );
                }
                const trs: Array<[string, unknown]> = [
                  ['en', v.meaningEn ?? v.meaning_en],
                  ['hi', v.meaningHi ?? v.meaning_hi],
                  ['hinglish', v.meaningHinglish ?? v.meaning_hinglish],
                  ['sa', v.meaningSa ?? v.meaning_sa],
                ];
                for (const [lc, txt] of trs) {
                  if (typeof txt === 'string' && txt.trim()) {
                    await tx.query(
                      `INSERT INTO translations (id, verse_id, language_code, full_meaning, provenance)
                       VALUES ($1,$2,$3,$4,'editorial_reviewed')`,
                      [newId(), vId, lc, txt.trim()]
                    );
                  }
                }
              }
            });

            if (!inserted) {
              await db.query(
                `UPDATE bulk_job_items SET status = 'skipped', attempt_count = attempt_count + 1, error_message = 'Duplicate slug', processed_at = NOW() WHERE id = $1`,
                [item.id]
              );
              continue;
            }
          }
        } else if (item.target_record_id) {
          const tid = item.target_record_id;
          switch (job.operation_type) {
            case 'bulk_publish':
              if (job.target_entity === 'scriptures') {
                await db.query(
                  `UPDATE scriptures SET publication_status = 'published', verification_status = 'published', updated_at = NOW() WHERE id = $1`,
                  [tid]
                );
              } else {
                await db.query(
                  `UPDATE ${table} SET publication_status = 'published', updated_at = NOW() WHERE id = $1`,
                  [tid]
                );
              }
              break;
            case 'bulk_unpublish':
              await db.query(`UPDATE ${table} SET publication_status = 'draft', updated_at = NOW() WHERE id = $1`, [tid]);
              break;
            case 'bulk_archive':
              await db.query(`UPDATE ${table} SET publication_status = 'archived', updated_at = NOW() WHERE id = $1`, [tid]);
              break;
            case 'bulk_restore':
              await db.query(`UPDATE ${table} SET publication_status = 'draft', updated_at = NOW() WHERE id = $1`, [tid]);
              break;
            case 'bulk_delete':
              if (job.target_entity === 'scriptures') {
                await db.transaction(async (tx) => {
                  const sc = await tx.query<{ slug: string }>('SELECT slug FROM scriptures WHERE id = $1 LIMIT 1', [tid]);
                  if (sc.rows[0]) {
                    await tx.query(
                      'UPDATE nitya_entries SET scripture_slug = NULL, updated_at = NOW() WHERE scripture_slug = $1',
                      [sc.rows[0].slug]
                    );
                  }
                  await tx.query('DELETE FROM scriptures WHERE id = $1', [tid]);
                });
              } else {
                await db.query(`DELETE FROM ${table} WHERE id = $1`, [tid]);
              }
              break;
            case 'bulk_category':
              if (job.payload.category) {
                await db.query(`UPDATE ${table} SET category = $1, updated_at = NOW() WHERE id = $2`, [job.payload.category, tid]);
              }
              break;
            case 'bulk_language':
              if (job.payload.original_language) {
                await db.query(`UPDATE ${table} SET original_language = $1, updated_at = NOW() WHERE id = $2`, [job.payload.original_language, tid]);
              }
              break;
            case 'bulk_status':
              if (job.target_entity === 'users' && job.payload.status) {
                await db.query(`UPDATE users SET status = $1, updated_at = NOW() WHERE id = $2`, [job.payload.status, tid]);
              } else if (job.target_entity === 'scriptures' && job.payload.verification_status) {
                await db.query(`UPDATE scriptures SET verification_status = $1, updated_at = NOW() WHERE id = $2`, [job.payload.verification_status, tid]);
              }
              break;
            case 'bulk_update':
            case 'bulk_metadata':
              if (job.target_entity === 'scriptures') {
                await db.query(
                  `UPDATE scriptures SET
                     deity = COALESCE($1, deity),
                     copyright_info = COALESCE($2, copyright_info),
                     version = version + 1,
                     updated_at = NOW()
                   WHERE id = $3`,
                  [job.payload.deity ?? null, job.payload.copyright_info ?? null, tid]
                );
              }
              break;
          }
        }

        await db.query(
          `UPDATE bulk_job_items SET status = 'succeeded', attempt_count = attempt_count + 1, error_message = NULL, processed_at = NOW() WHERE id = $1`,
          [item.id]
        );
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Item processing failed';
        await db.query(
          `UPDATE bulk_job_items SET status = 'failed', attempt_count = attempt_count + 1, error_message = $1, processed_at = NOW() WHERE id = $2`,
          [errMsg.slice(0, 500), item.id]
        );
        await db.query(
          `INSERT INTO bulk_job_failures (id, job_id, item_id, target_record_id, error_code, error_message, raw_payload, is_retryable)
           VALUES ($1,$2,$3,$4,'ITEM_ERROR',$5,$6::jsonb,TRUE)`,
          [newId(), jobId, item.id, item.target_record_id, errMsg.slice(0, 500), item.input_payload ? JSON.stringify(item.input_payload) : null]
        );
      }
    }

    // Recompute checkpoint counts from authoritative bulk_job_items table
    await db.query(
      `UPDATE bulk_jobs SET
         processed_count = (SELECT COUNT(*)::int FROM bulk_job_items WHERE job_id = $1 AND status <> 'pending'),
         succeeded_count = (SELECT COUNT(*)::int FROM bulk_job_items WHERE job_id = $1 AND status = 'succeeded'),
         failed_count = (SELECT COUNT(*)::int FROM bulk_job_items WHERE job_id = $1 AND status = 'failed'),
         skipped_count = (SELECT COUNT(*)::int FROM bulk_job_items WHERE job_id = $1 AND status = 'skipped'),
         last_checkpoint_offset = $2,
         updated_at = NOW()
       WHERE id = $1`,
      [jobId, lastOffset]
    );

    chunksRun += 1;
  }

  // Finalize status if no pending items remain
  const finalCounts = await db.query<{ pending: string; succeeded: string; failed: string; status: string }>(
    `SELECT
       (SELECT COUNT(*)::text FROM bulk_job_items WHERE job_id = $1 AND status = 'pending') AS pending,
       (SELECT COUNT(*)::text FROM bulk_job_items WHERE job_id = $1 AND status = 'succeeded') AS succeeded,
       (SELECT COUNT(*)::text FROM bulk_job_items WHERE job_id = $1 AND status = 'failed') AS failed,
       (SELECT status FROM bulk_jobs WHERE id = $1) AS status`,
    [jobId]
  );
  const fc = finalCounts.rows[0];
  if (fc && fc.status === 'running' && Number(fc.pending) === 0) {
    const failed = Number(fc.failed);
    const succeeded = Number(fc.succeeded);
    const finalStatus =
      failed === 0 ? 'completed' : succeeded > 0 ? 'partially_completed' : 'failed';
    await db.query(
      `UPDATE bulk_jobs SET status = $1, completed_at = NOW(), updated_at = NOW() WHERE id = $2`,
      [finalStatus, jobId]
    );
  }

  const outRes = await db.query<BulkJobRow>('SELECT * FROM bulk_jobs WHERE id = $1', [jobId]);
  return outRes.rows[0]!;
}

export async function retryFailedBulkItems(jobId: string): Promise<number> {
  const db = getDb();
  const res = await db.query(
    `UPDATE bulk_job_items SET status = 'pending', error_message = NULL WHERE job_id = $1 AND status = 'failed'`,
    [jobId]
  );
  if (res.rowCount > 0) {
    await db.query(
      `UPDATE bulk_jobs SET status = 'pending', failed_count = 0, completed_at = NULL, updated_at = NOW() WHERE id = $1`,
      [jobId]
    );
  }
  return res.rowCount;
}
