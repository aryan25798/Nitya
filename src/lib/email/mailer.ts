/**
 * Transactional email delivery via Resend REST API (zero extra npm dependencies).
 * When RESEND_API_KEY is not configured, safely returns { sent: false, configured: false }
 * without bypassing verification or exposing tokens to clients.
 */

export interface EmailSendResult {
  sent: boolean;
  configured: boolean;
  sandboxRestricted?: boolean;
  error?: string;
}

function getAppBaseUrl(fallbackOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && configured.startsWith('http')) return configured.replace(/\/+$/, '');
  if (fallbackOrigin && fallbackOrigin.startsWith('http')) return fallbackOrigin.replace(/\/+$/, '');
  return 'http://localhost:3000';
}

async function sendEmail(to: string, subject: string, html: string): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || 'NityaDham <noreply@nityadham.app>';
  if (!apiKey) {
    console.warn(
      JSON.stringify({
        level: 'warn',
        event: 'email_provider_unconfigured',
        subject,
        timestamp: new Date().toISOString(),
      })
    );
    return { sent: false, configured: false };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [to], subject, html }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      const recipientDomain = to.includes('@') ? to.split('@')[1] : 'unknown';
      const sandboxRestricted =
        res.status === 403 && /only send testing emails to your own email|verify a domain/i.test(txt);
      console.error(
        JSON.stringify({
          level: 'error',
          event: 'email_send_failed',
          status: res.status,
          recipientDomain,
          sandboxRestricted,
          detail: txt.slice(0, 200),
          timestamp: new Date().toISOString(),
        })
      );
      return {
        sent: false,
        configured: true,
        sandboxRestricted,
        error: sandboxRestricted
          ? 'Resend sandbox sender (onboarding@resend.dev) can only deliver to the Resend account owner email until a custom domain is verified.'
          : `Email API ${res.status}: ${txt.slice(0, 120)}`,
      };
    }
    return { sent: true, configured: true };
  } catch (err) {
    return {
      sent: false,
      configured: true,
      error: err instanceof Error ? err.message : 'Email delivery failed',
    };
  }
}

export async function sendVerificationEmail(
  to: string,
  token: string,
  origin?: string
): Promise<EmailSendResult> {
  const verifyUrl = `${getAppBaseUrl(origin)}/verify-email?token=${encodeURIComponent(token)}`;
  const html = `
    <div style="font-family:Georgia,serif;background:#FAF6F0;color:#1A1512;padding:32px;border-radius:12px;max-width:560px;margin:auto;border:1px solid #E3D6C4">
      <p style="font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#B99A62;margin:0 0 8px">NityaDham • Digital Pooja Ghar</p>
      <h1 style="font-size:26px;margin:0 0 12px;font-weight:600">Verify your email address</h1>
      <p style="font-size:15px;line-height:1.6;color:#4E4238">
        Namaste. Please verify your email address to activate your NityaDham sanctuary account. This link expires in 24 hours.
      </p>
      <p style="margin:24px 0">
        <a href="${verifyUrl}" style="display:inline-block;background:#C83E2B;color:#FAF6F0;text-decoration:none;padding:12px 24px;border-radius:9999px;font-family:system-ui,sans-serif;font-size:14px;font-weight:600">
          Verify Email Address
        </a>
      </p>
      <p style="font-size:12px;color:#7A6B5D">If you did not create this account, you may safely ignore this email.</p>
    </div>
  `;
  return sendEmail(to, 'Verify your NityaDham account', html);
}

export async function sendPasswordResetEmail(
  to: string,
  token: string,
  origin?: string
): Promise<EmailSendResult> {
  const resetUrl = `${getAppBaseUrl(origin)}/reset-password?token=${encodeURIComponent(token)}`;
  const html = `
    <div style="font-family:Georgia,serif;background:#FAF6F0;color:#1A1512;padding:32px;border-radius:12px;max-width:560px;margin:auto;border:1px solid #E3D6C4">
      <p style="font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#B99A62;margin:0 0 8px">NityaDham • Account Security</p>
      <h1 style="font-size:26px;margin:0 0 12px;font-weight:600">Reset your password</h1>
      <p style="font-size:15px;line-height:1.6;color:#4E4238">
        We received a request to reset your NityaDham password. This single-use link expires in 1 hour.
      </p>
      <p style="margin:24px 0">
        <a href="${resetUrl}" style="display:inline-block;background:#C83E2B;color:#FAF6F0;text-decoration:none;padding:12px 24px;border-radius:9999px;font-family:system-ui,sans-serif;font-size:14px;font-weight:600">
          Reset Password
        </a>
      </p>
      <p style="font-size:12px;color:#7A6B5D">If you did not request a reset, no change was made to your account.</p>
    </div>
  `;
  return sendEmail(to, 'Reset your NityaDham password', html);
}
