import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { requireAdmin } from '@/lib/security/rbac';
import { newId } from '@/lib/security/password';
import { writeAuditLog } from '@/lib/audit/logger';
import { isValidUuid } from '@/lib/security/sanitize';

const AUDIO_EXT_RE = /\.(mp3|m4a|wav|ogg|opus|aac)(\?.*)?$/i;

const CreateAudioSchema = z.object({
  title: z.string().min(1).max(200),
  audioUrl: z.string().url().refine((u) => {
    try {
      const p = new URL(u);
      return p.protocol === 'https:' && !p.username && !p.password && AUDIO_EXT_RE.test(p.pathname);
    } catch {
      return false;
    }
  }, 'Audio URL must be a valid HTTPS link ending in .mp3, .m4a, .wav, .ogg, .opus, or .aac'),
  artistOrReciter: z.string().max(160).optional(),
  durationSeconds: z.number().int().min(0).max(86400).default(0),
  licenseType: z.string().max(160).default('Public Domain / Licensed'),
  attribution: z.string().max(400).optional(),
  isActive: z.boolean().default(true),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin('scriptures.read');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid scripture identifier' }, { status: 400 });

  const db = getDb();
  const res = await db.query(
    `SELECT id, scripture_id, title, artist_or_reciter, audio_url, duration_seconds, license_type, attribution, is_active, created_at
     FROM audio_assets WHERE scripture_id = $1 ORDER BY created_at DESC`,
    [id]
  );
  return NextResponse.json({ items: res.rows });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin('scriptures.update');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid scripture identifier' }, { status: 400 });

  const body = await req.json().catch(() => null);
  const parsed = CreateAudioSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid audio asset payload' },
      { status: 400 }
    );
  }

  const db = getDb();
  const parent = await db.query<{ id: string }>('SELECT id FROM scriptures WHERE id = $1 LIMIT 1', [id]);
  if (!parent.rows[0]) return NextResponse.json({ error: 'Parent scripture not found' }, { status: 404 });

  const audioId = newId();
  const d = parsed.data;
  const ins = await db.query(
    `INSERT INTO audio_assets (id, scripture_id, title, artist_or_reciter, audio_url, duration_seconds, license_type, attribution, is_active)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING id, scripture_id, title, artist_or_reciter, audio_url, duration_seconds, license_type, attribution, is_active, created_at`,
    [
      audioId,
      id,
      d.title.trim(),
      d.artistOrReciter?.trim() || null,
      d.audioUrl.trim(),
      d.durationSeconds,
      d.licenseType.trim(),
      d.attribution?.trim() || null,
      d.isActive,
    ]
  );

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'scripture.audio_created',
    targetEntity: 'audio_assets',
    targetId: audioId,
    result: 'success',
    metadata: { scriptureId: id, title: d.title },
  });

  return NextResponse.json({ ok: true, item: ins.rows[0] }, { status: 201 });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin('scriptures.update');
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!isValidUuid(id)) return NextResponse.json({ error: 'Invalid scripture identifier' }, { status: 400 });

  const audioId = new URL(req.url).searchParams.get('audioId');
  if (!audioId || !isValidUuid(audioId)) {
    return NextResponse.json({ error: 'Valid audioId query parameter required' }, { status: 400 });
  }

  const db = getDb();
  const res = await db.query<{ id: string }>(
    'DELETE FROM audio_assets WHERE id = $1 AND scripture_id = $2 RETURNING id',
    [audioId, id]
  );
  if (!res.rows[0]) return NextResponse.json({ error: 'Audio asset not found' }, { status: 404 });

  await writeAuditLog({
    actorType: 'admin',
    actorId: auth.admin.adminId,
    actorEmail: auth.admin.email,
    action: 'scripture.audio_deleted',
    targetEntity: 'audio_assets',
    targetId: audioId,
    result: 'success',
    metadata: { scriptureId: id },
  });

  return NextResponse.json({ ok: true, removedId: audioId });
}
