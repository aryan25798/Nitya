import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { revokeUserSession, USER_SESSION_COOKIE } from '@/lib/security/session';

export async function POST() {
  const jar = await cookies();
  await revokeUserSession(jar.get(USER_SESSION_COOKIE)?.value);
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(USER_SESSION_COOKIE);
  return res;
}
