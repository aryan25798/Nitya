import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getUserSession } from '@/lib/security/session';
import { calculatePanchang } from '@/lib/panchang/calculator';
import { CITY_PRESETS } from '@/lib/panchang/cities';

export async function GET(req: Request) {
  const user = await getUserSession();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const date = searchParams.get('date') || new Date().toISOString().slice(0, 10);
  const cityParam = searchParams.get('city') || 'New Delhi';
  const latParam = searchParams.get('lat');
  const lonParam = searchParams.get('lon');
  const tzParam = searchParams.get('tz');

  const preset = CITY_PRESETS.find((c) => c.name.toLowerCase() === cityParam.toLowerCase());
  const latitude = latParam ? Number(latParam) : preset?.latitude ?? 28.6139;
  const longitude = lonParam ? Number(lonParam) : preset?.longitude ?? 77.209;
  const timezone = tzParam || preset?.timezone || 'Asia/Kolkata';
  const city = preset?.name || cityParam;

  const db = getDb();
  const overrideRes = await db.query<{
    tithi: string;
    nakshatra: string;
    yoga: string;
    karana: string;
    sunrise: string;
    sunset: string;
    rahu_kaal: string;
    abhijit_muhurat: string;
    paksha: string;
    special_observances: string[];
    source_info: string;
    updated_at: string;
  }>(
    `SELECT tithi, nakshatra, yoga, karana, sunrise, sunset, rahu_kaal, abhijit_muhurat,
            paksha, special_observances, source_info, updated_at
     FROM panchang_records
     WHERE record_date = $1 AND LOWER(city) = LOWER($2) AND is_admin_override = TRUE
     LIMIT 1`,
    [date, city]
  );

  const calc = calculatePanchang({ date, city, latitude, longitude, timezone });
  const override = overrideRes.rows[0];
  const result = override
    ? {
        ...calc,
        tithi: override.tithi,
        nakshatra: override.nakshatra,
        yoga: override.yoga,
        karana: override.karana,
        sunrise: override.sunrise,
        sunset: override.sunset,
        rahuKaal: override.rahu_kaal,
        abhijitMuhurat: override.abhijit_muhurat,
        paksha: override.paksha,
        specialObservances: override.special_observances,
        sourceInfo: override.source_info,
        lastUpdated: override.updated_at,
        isAdminOverride: true,
      }
    : calc;

  // Include matching festivals on that date
  const festRes = await db.query(
    `SELECT slug, name, category, deity, tithi_name, description
     FROM festivals WHERE festival_date = $1 AND publication_status = 'published'`,
    [date]
  );

  return NextResponse.json(
    {
      panchang: result,
      festivals: festRes.rows,
      cities: CITY_PRESETS,
    },
    {
      headers: {
        'Cache-Control': 'private, no-store',
      },
    }
  );
}
