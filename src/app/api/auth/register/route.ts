import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { generateToken, hashPassword, newId, sha256 } from '@/lib/security/password';
import { checkRateLimitAsync, getClientIp } from '@/lib/security/rate-limit';
import { sendVerificationEmail } from '@/lib/email/mailer';
import { writeAuditLog } from '@/lib/audit/logger';

const RegisterSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  displayName: z.string().min(1).max(80).optional(),
  preferredLanguage: z.enum(['hi', 'hinglish', 'en', 'sa']).optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimitAsync(`auth:register:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many registration attempts. Please try again later.' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please enter a valid email address and a password of at least 8 characters.' },
      { status: 400 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const displayName = (parsed.data.displayName || email.split('@')[0] || 'Devotee').trim();
  const db = getDb();

  const existing = await db.query<{ id: string; email_verified: boolean; status: string }>(
    'SELECT id, email_verified, status FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
    [email]
  );

  // Anti-enumeration generic success response for already-existing accounts
  if (existing.rows[0]) {
    if (!existing.rows[0].email_verified && existing.rows[0].status === 'active') {
      const token = generateToken(32);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await db.query(
        `INSERT INTO email_verification_tokens (id, user_id, token_hash, expires_at) VALUES ($1,$2,$3,$4)`,
        [newId(), existing.rows[0].id, sha256(token), expiresAt.toISOString()]
      );
      await sendVerificationEmail(email, token, new URL(req.url).origin);
    }
    return NextResponse.json(
      {
        ok: true,
        verificationRequired: true,
        message: 'If this email is eligible, a verification link has been sent. Please verify your email before signing in.',
      },
      { status: 201 }
    );
  }

  const userId = newId();
  const rawVerifyToken = generateToken(32);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO users (id, email, password_hash, status, email_verified, auth_provider)
       VALUES ($1,$2,$3,'active',FALSE,'email')`,
      [userId, email, hashPassword(parsed.data.password)]
    );
    const prefLang = parsed.data.preferredLanguage ?? 'en';
    const prefScript = prefLang === 'hi' || prefLang === 'sa' ? 'Devanagari' : 'Devanagari';
    await tx.query(
      `INSERT INTO user_profiles (user_id, display_name, preferred_language, ai_language, translation_language, preferred_script)
       VALUES ($1,$2,$3,$3,$3,$4)`,
      [userId, displayName, prefLang, prefScript]
    );
    await tx.query(`INSERT INTO user_preferences (user_id) VALUES ($1)`, [userId]);
    await tx.query(`INSERT INTO japamala_goals (id, user_id, daily_malas) VALUES ($1,$2,1)`, [newId(), userId]);
    await tx.query(
      `INSERT INTO email_verification_tokens (id, user_id, token_hash, expires_at) VALUES ($1,$2,$3,$4)`,
      [newId(), userId, sha256(rawVerifyToken), expiresAt.toISOString()]
    );
  });

  const emailRes = await sendVerificationEmail(email, rawVerifyToken, new URL(req.url).origin);

  await writeAuditLog({
    actorType: 'user',
    actorId: userId,
    actorEmail: email,
    action: 'user.register_pending_verification',
    targetEntity: 'users',
    targetId: userId,
    result: 'success',
    ipAddress: ip,
  });

  const deliveryWarning =
    emailRes.configured && !emailRes.sent
      ? emailRes.sandboxRestricted
        ? 'Verification email could not be delivered because Resend is using its testing sender (onboarding@resend.dev), which only delivers to the Resend account owner email. Verify a domain in Resend or sign in with Google.'
        : emailRes.error || 'Verification email could not be delivered right now.'
      : undefined;

  // NEVER create a session or set a cookie before email verification!
  return NextResponse.json(
    {
      ok: true,
      verificationRequired: true,
      emailSent: emailRes.sent,
      emailConfigured: emailRes.configured,
      sandboxRestricted: Boolean(emailRes.sandboxRestricted),
      deliveryWarning,
      message: !emailRes.configured
        ? 'Account created in pending-verification state. Email delivery (RESEND_API_KEY) is not configured on this server yet, so verification emails cannot be sent until configured.'
        : emailRes.sent
          ? 'Account created. Please check your inbox and verify your email address before signing in.'
          : deliveryWarning || 'Account created, but we could not send the verification email right now.',
    },
    { status: 201 }
  );
}
