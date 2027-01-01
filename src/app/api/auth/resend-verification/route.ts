import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { generateToken, newId, sha256 } from '@/lib/security/password';
import { checkRateLimitAsync, getClientIp } from '@/lib/security/rate-limit';
import { sendVerificationEmail } from '@/lib/email/mailer';

const ResendSchema = z.object({ email: z.string().email().max(255) });

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimitAsync(`auth:resend:${ip}`, 5, 15 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests. Please wait before trying again.' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = ResendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
  }

  const email = parsed.data.email.trim().toLowerCase();
  const db = getDb();
  const res = await db.query<{ id: string; email_verified: boolean; status: string }>(
    'SELECT id, email_verified, status FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
    [email]
  );
  const user = res.rows[0];
  let emailConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
  let emailSent: boolean | undefined;
  let sandboxRestricted = false;
  let deliveryWarning: string | undefined;

  if (user && user.status === 'active' && !user.email_verified) {
    const token = generateToken(32);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await db.query(
      `INSERT INTO email_verification_tokens (id, user_id, token_hash, expires_at) VALUES ($1,$2,$3,$4)`,
      [newId(), user.id, sha256(token), expiresAt.toISOString()]
    );
    const sent = await sendVerificationEmail(email, token, new URL(req.url).origin);
    emailConfigured = sent.configured;
    emailSent = sent.sent;
    sandboxRestricted = Boolean(sent.sandboxRestricted);
    if (sent.configured && !sent.sent) {
      deliveryWarning = sent.sandboxRestricted
        ? 'Resend testing sender (onboarding@resend.dev) can only email the Resend account owner until a custom domain is verified.'
        : sent.error || 'Could not deliver verification email.';
    }
  }

  return NextResponse.json({
    ok: true,
    emailConfigured,
    emailSent,
    sandboxRestricted,
    deliveryWarning,
    message: !emailConfigured
      ? 'Email delivery (RESEND_API_KEY) is not configured on this server yet.'
      : deliveryWarning
        ? deliveryWarning
        : 'If an unverified account exists for this email, a new verification link has been sent.',
  });
}
