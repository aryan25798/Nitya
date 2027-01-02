import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { LANGUAGE_COOKIE, type AppLanguage } from '@/lib/i18n/types';

const LangEnum = z.enum(['hi', 'hinglish', 'en', 'sa']);

const UpdatePreferencesSchema = z.object({
  displayName: z.string().min(2).max(80).optional(),
  preferredLanguage: LangEnum.optional(),
  aiLanguage: LangEnum.optional(),
  translationLanguage: LangEnum.optional(),
  preferredScript: z.enum(['Devanagari', 'IAST', 'Latin']).optional(),
  syncAllLanguages: z.boolean().optional(),
  theme: z.enum(['day', 'evening']).optional(),
  fontSize: z.enum(['sm', 'md', 'lg', 'xl']).optional(),
  showTransliteration: z.boolean().optional(),
  showWordMeaning: z.boolean().optional(),
  showFullMeaning: z.boolean().optional(),
  dailyMalaGoal: z.number().int().min(1).max(108).optional(),
  hapticsEnabled: z.boolean().optional(),
  city: z.string().min(1).max(80).optional(),
  ishtaDevata: z.string().max(60).nullable().optional(),
  panchangTradition: z.enum(['purnimanta', 'amanta']).optional(),
  onboardingCompleted: z.boolean().optional(),
});

function setLangCookie(res: NextResponse, lang: AppLanguage) {
  res.cookies.set(LANGUAGE_COOKIE, lang, {
    httpOnly: false,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.ALLOW_INSECURE_COOKIES !== 'true',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function GET() {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const db = getDb();
  const res = await db.query<{
    preferred_language: AppLanguage;
    ai_language: AppLanguage;
    translation_language: AppLanguage;
    preferred_script: string;
    city: string;
    ishta_devata: string | null;
    panchang_tradition: 'purnimanta' | 'amanta' | null;
    onboarding_completed: boolean | null;
    theme: string | null;
    font_size: string | null;
    show_transliteration: boolean | null;
    show_word_meaning: boolean | null;
    show_full_meaning: boolean | null;
  }>(
    `SELECT p.preferred_language, p.ai_language, p.translation_language, p.preferred_script, p.city,
            p.ishta_devata, p.panchang_tradition, p.onboarding_completed,
            pr.theme, pr.font_size, pr.show_transliteration, pr.show_word_meaning, pr.show_full_meaning
     FROM user_profiles p
     LEFT JOIN user_preferences pr ON pr.user_id = p.user_id
     WHERE p.user_id = $1
     LIMIT 1`,
    [user.userId]
  );

  const row = res.rows[0];
  return NextResponse.json(
    {
      preferredLanguage: row?.preferred_language ?? user.preferredLanguage,
      aiLanguage: row?.ai_language ?? user.aiLanguage,
      translationLanguage: row?.translation_language ?? user.translationLanguage,
      preferredScript: row?.preferred_script ?? user.preferredScript,
      city: row?.city ?? 'New Delhi',
      ishtaDevata: row?.ishta_devata ?? null,
      panchangTradition: row?.panchang_tradition ?? 'purnimanta',
      onboardingCompleted: row?.onboarding_completed ?? true,
      theme: row?.theme ?? 'day',
      fontSize: row?.font_size ?? 'md',
      showTransliteration: row?.show_transliteration ?? true,
      showWordMeaning: row?.show_word_meaning ?? true,
      showFullMeaning: row?.show_full_meaning ?? true,
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}

export async function PATCH(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = UpdatePreferencesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid preferences payload' }, { status: 400 });
  }

  const d = parsed.data;
  const nextPreferred = d.preferredLanguage ?? user.preferredLanguage;
  const nextAi = d.syncAllLanguages && d.preferredLanguage ? d.preferredLanguage : d.aiLanguage ?? user.aiLanguage;
  const nextTrans =
    d.syncAllLanguages && d.preferredLanguage ? d.preferredLanguage : d.translationLanguage ?? user.translationLanguage;
  const nextScript =
    d.preferredScript ??
    (nextPreferred === 'hi' || nextPreferred === 'sa' ? 'Devanagari' : user.preferredScript || 'Devanagari');

  const db = getDb();
  const nextDisplayName = d.displayName?.trim() || user.displayName;
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO user_profiles (
         user_id, display_name, preferred_language, ai_language, translation_language,
         preferred_script, city, ishta_devata, panchang_tradition, onboarding_completed, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7, 'New Delhi'), $8, COALESCE($9, 'purnimanta'), COALESCE($10, FALSE), NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         display_name = $2,
         preferred_language = $3,
         ai_language = $4,
         translation_language = $5,
         preferred_script = $6,
         city = COALESCE($7, user_profiles.city),
         ishta_devata = CASE WHEN $11::boolean THEN $8 ELSE user_profiles.ishta_devata END,
         panchang_tradition = COALESCE($9, user_profiles.panchang_tradition),
         onboarding_completed = COALESCE($10, user_profiles.onboarding_completed),
         updated_at = NOW()`,
      [
        user.userId,
        nextDisplayName,
        nextPreferred,
        nextAi,
        nextTrans,
        nextScript,
        d.city ?? null,
        d.ishtaDevata ?? null,
        d.panchangTradition ?? null,
        d.onboardingCompleted ?? null,
        d.ishtaDevata !== undefined,
      ]
    );

    if (
      d.theme !== undefined ||
      d.fontSize !== undefined ||
      d.showTransliteration !== undefined ||
      d.showWordMeaning !== undefined ||
      d.showFullMeaning !== undefined ||
      d.dailyMalaGoal !== undefined ||
      d.hapticsEnabled !== undefined
    ) {
      await tx.query(
        `INSERT INTO user_preferences (user_id, theme, font_size, show_transliteration, show_word_meaning, show_full_meaning, daily_mala_goal, haptics_enabled, updated_at)
         VALUES ($1, COALESCE($2, 'day'), COALESCE($3, 'md'), COALESCE($4, TRUE), COALESCE($5, TRUE), COALESCE($6, TRUE), COALESCE($7, 1), COALESCE($8, TRUE), NOW())
         ON CONFLICT (user_id) DO UPDATE SET
           theme = COALESCE($2, user_preferences.theme),
           font_size = COALESCE($3, user_preferences.font_size),
           show_transliteration = COALESCE($4, user_preferences.show_transliteration),
           show_word_meaning = COALESCE($5, user_preferences.show_word_meaning),
           show_full_meaning = COALESCE($6, user_preferences.show_full_meaning),
           daily_mala_goal = COALESCE($7, user_preferences.daily_mala_goal),
           haptics_enabled = COALESCE($8, user_preferences.haptics_enabled),
           updated_at = NOW()`,
        [
          user.userId,
          d.theme ?? null,
          d.fontSize ?? null,
          d.showTransliteration ?? null,
          d.showWordMeaning ?? null,
          d.showFullMeaning ?? null,
          d.dailyMalaGoal ?? null,
          d.hapticsEnabled ?? null,
        ]
      );
    }

    // Keep future active reminders aligned when user changes their primary language
    if (d.preferredLanguage) {
      await tx.query(
        `UPDATE reminders SET language_code = $1, updated_at = NOW() WHERE user_id = $2 AND status = 'active'`,
        [nextPreferred, user.userId]
      );
    }
  });

  const res = NextResponse.json(
    {
      ok: true,
      displayName: nextDisplayName,
      city: d.city,
      preferredLanguage: nextPreferred,
      aiLanguage: nextAi,
      translationLanguage: nextTrans,
      preferredScript: nextScript,
    },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
  setLangCookie(res, nextPreferred);
  return res;
}
