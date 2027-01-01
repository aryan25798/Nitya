import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { sha256 } from '@/lib/security/password';
import { writeAuditLog } from '@/lib/audit/logger';

async function verifyToken(rawToken: string) {
  const tokenHash = sha256(rawToken);
  const db = getDb();

  const res = await db.query<{ id: string; user_id: string }>(
    `SELECT id, user_id FROM email_verification_tokens
     WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
     LIMIT 1`,
    [tokenHash]
  );
  const tok = res.rows[0];
  if (!tok) return null;

  await db.transaction(async (tx) => {
    await tx.query('UPDATE email_verification_tokens SET used_at = NOW() WHERE id = $1', [tok.id]);
    await tx.query('UPDATE users SET email_verified = TRUE, updated_at = NOW() WHERE id = $1', [tok.user_id]);
  });

  await writeAuditLog({
    actorType: 'user',
    actorId: tok.user_id,
    action: 'user.email_verified',
    targetEntity: 'users',
    targetId: tok.user_id,
    result: 'success',
  });

  return tok.user_id;
}

const TokenSchema = z.object({ token: z.string().min(16).max(256) });

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get('token') || '';
  if (token.length < 16) {
    return NextResponse.json({ error: 'Invalid or missing verification token.' }, { status: 400 });
  }
  const userId = await verifyToken(token);
  if (!userId) {
    return NextResponse.json({ error: 'This verification link is invalid or has expired.' }, { status: 400 });
  }
  return NextResponse.json({ ok: true, verified: true });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = TokenSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid verification token.' }, { status: 400 });
  }
  const userId = await verifyToken(parsed.data.token);
  if (!userId) {
    return NextResponse.json({ error: 'This verification link is invalid or has expired.' }, { status: 400 });
  }
  return NextResponse.json({ ok: true, verified: true });
}
