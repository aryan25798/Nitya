import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';

export async function GET() {
  const user = await getUserSession();
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null });
  }
  const db = getDb();
  const prefs = await db.query(
    'SELECT theme, font_size, show_transliteration, show_word_meaning, show_full_meaning, default_repeat_mode, daily_mala_goal, haptics_enabled FROM user_preferences WHERE user_id = $1',
    [user.userId]
  );
  const profile = await db.query(
    'SELECT display_name, preferred_language, preferred_script, city, latitude, longitude, timezone FROM user_profiles WHERE user_id = $1',
    [user.userId]
  );
  return NextResponse.json({
    authenticated: true,
    user: {
      id: user.userId,
      email: user.email,
      displayName: user.displayName,
      profile: profile.rows[0] ?? null,
      preferences: prefs.rows[0] ?? null,
    },
  });
}
