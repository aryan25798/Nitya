import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/security/session';

export async function GET() {
  const user = await getUserSession();
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, user });
}
