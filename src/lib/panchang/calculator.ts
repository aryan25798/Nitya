/**
 * Astronomical Panchang Engine
 * Based on Jean Meeus solar/lunar longitude approximations, Lahiri Ayanamsa,
 * and standard solar elevation sunrise/sunset computation.
 * Clearly attributed so users see exact calculation metadata and source.
 */

const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya',
];

const NAKSHATRA_NAMES = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
  'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
  'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
];

const YOGA_NAMES = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda',
  'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva',
  'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan',
  'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla',
  'Brahma', 'Indra', 'Vaidhriti',
];

const KARANA_ROTATING = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti (Bhadra)'];

// 0=Sunday .. 6=Saturday Rahu Kaal, Gulika Kaal, Yamaganda eighth-segment index (1-based)
const RAHU_KAAL_SEGMENT: Record<number, number> = {
  0: 8, // Sun
  1: 2, // Mon
  2: 7, // Tue
  3: 5, // Wed
  4: 6, // Thu
  5: 4, // Fri
  6: 3, // Sat
};

const GULIKA_SEGMENT: Record<number, number> = {
  0: 7,
  1: 6,
  2: 5,
  3: 4,
  4: 3,
  5: 2,
  6: 1,
};

const YAMAGANDA_SEGMENT: Record<number, number> = {
  0: 5,
  1: 4,
  2: 3,
  3: 2,
  4: 1,
  5: 7,
  6: 6,
};

const LUNAR_MONTHS = [
  'Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha',
  'Shravana', 'Bhadrapada', 'Ashwin', 'Kartika',
  'Margashirsha', 'Pausha', 'Magha', 'Phalguna',
];

function norm360(deg: number): number {
  let d = deg % 360;
  if (d < 0) d += 360;
  return d;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function julianDay(year: number, month: number, day: number, utcHour = 0): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + utcHour / 24 + B - 1524.5;
}

function sunLongitudeDeg(jd: number): number {
  const T = (jd - 2451545.0) / 36525.0;
  const L0 = norm360(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
  const M = norm360(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(toRad(M)) +
    (0.019993 - 0.000101 * T) * Math.sin(toRad(2 * M)) +
    0.000289 * Math.sin(toRad(3 * M));
  return norm360(L0 + C);
}

function moonLongitudeDeg(jd: number): number {
  const T = (jd - 2451545.0) / 36525.0;
  const Lp = norm360(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T);
  const D = norm360(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T);
  const M = norm360(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T);
  const Mp = norm360(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T);
  const F = norm360(93.272095 + 483202.0175233 * T - 0.0036539 * T * T);

  const lon =
    Lp +
    6.288774 * Math.sin(toRad(Mp)) +
    1.274027 * Math.sin(toRad(2 * D - Mp)) +
    0.658314 * Math.sin(toRad(2 * D)) +
    0.213618 * Math.sin(toRad(2 * Mp)) -
    0.185116 * Math.sin(toRad(M)) -
    0.114332 * Math.sin(toRad(2 * F));

  return norm360(lon);
}

function lahiriAyanamsaDeg(jd: number): number {
  const yearsSince2000 = (jd - 2451545.0) / 365.25;
  return 23.857 + yearsSince2000 * 0.013969;
}

function computeSunriseSunsetMinutesUtc(
  year: number,
  month: number,
  day: number,
  lat: number,
  lon: number
): { sunriseMinUtc: number; sunsetMinUtc: number } {
  const start = Date.UTC(year, 0, 0);
  const current = Date.UTC(year, month - 1, day);
  const doy = Math.floor((current - start) / 86400000);

  const gamma = ((2 * Math.PI) / 365) * (doy - 1);
  const eqtime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));
  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const latRad = toRad(lat);
  const zenith = toRad(90.833);
  const cosHa = (Math.cos(zenith) / (Math.cos(latRad) * Math.cos(decl))) - Math.tan(latRad) * Math.tan(decl);
  const clamped = Math.max(-1, Math.min(1, cosHa));
  const haDeg = toDeg(Math.acos(clamped));

  const sunriseMinUtc = 720 - 4 * (lon + haDeg) - eqtime;
  const sunsetMinUtc = 720 - 4 * (lon - haDeg) - eqtime;
  return { sunriseMinUtc, sunsetMinUtc };
}

function formatUtcMinutesInTz(dateStr: string, utcMinutes: number, timezone: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const baseMs = Date.UTC(y!, m! - 1, d!, 0, 0, 0);
  const target = new Date(baseMs + Math.round(utcMinutes) * 60000);
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: timezone,
    }).format(target);
  } catch {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    }).format(target);
  }
}

export interface CalculatedPanchang {
  date: string;
  city: string;
  latitude: number;
  longitude: number;
  timezone: string;
  tithi: string;
  tithiNumber: number;
  paksha: 'Shukla Paksha' | 'Krishna Paksha';
  nakshatra: string;
  yoga: string;
  karana: string;
  sunrise: string;
  sunset: string;
  rahuKaal: string;
  gulikaKaal: string;
  yamaganda: string;
  brahmaMuhurta: string;
  abhijitMuhurat: string;
  amantaMonth: string;
  purnimantaMonth: string;
  weekday: string;
  specialObservances: string[];
  sourceInfo: string;
  lastUpdated: string;
  isAdminOverride: boolean;
}

export function calculatePanchang(input: {
  date: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  timezone?: string;
}): CalculatedPanchang {
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(input.date)
    ? input.date
    : new Date().toISOString().slice(0, 10);
  const [year, month, day] = dateStr.split('-').map(Number);
  const lat = input.latitude ?? 28.6139;
  const lon = input.longitude ?? 77.209;
  const timezone = input.timezone || 'Asia/Kolkata';
  const city = input.city || 'New Delhi';

  // Evaluate at ~01:00 UTC (early morning IST) for traditional sunrise-associated tithi
  const { sunriseMinUtc, sunsetMinUtc } = computeSunriseSunsetMinutesUtc(year!, month!, day!, lat, lon);
  const jdAtSunrise = julianDay(year!, month!, day!, sunriseMinUtc / 60);

  const ayanamsa = lahiriAyanamsaDeg(jdAtSunrise);
  const sunTrop = sunLongitudeDeg(jdAtSunrise);
  const moonTrop = moonLongitudeDeg(jdAtSunrise);
  const sunSid = norm360(sunTrop - ayanamsa);
  const moonSid = norm360(moonTrop - ayanamsa);

  const elongation = norm360(moonTrop - sunTrop);
  const tithiIndex = Math.floor(elongation / 12) % 30;
  const tithiNumber = tithiIndex + 1;
  const paksha = tithiIndex < 15 ? 'Shukla Paksha' : 'Krishna Paksha';
  const tithi = `${paksha.split(' ')[0]} ${TITHI_NAMES[tithiIndex]}`;

  const nakshatraIndex = Math.floor(moonSid / (360 / 27)) % 27;
  const yogaIndex = Math.floor(norm360(sunSid + moonSid) / (360 / 27)) % 27;

  const karanaSlot = Math.floor(elongation / 6) % 60;
  let karana: string;
  if (karanaSlot === 0) karana = 'Kimstughna';
  else if (karanaSlot === 57) karana = 'Shakuni';
  else if (karanaSlot === 58) karana = 'Chatushpada';
  else if (karanaSlot === 59) karana = 'Naga';
  else karana = KARANA_ROTATING[(karanaSlot - 1) % 7]!;

  const daylightMin = Math.max(60, sunsetMinUtc - sunriseMinUtc);
  const dayDate = new Date(Date.UTC(year!, month! - 1, day!, 12, 0, 0));
  const dow = dayDate.getUTCDay();
  const weekday = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dow]!;

  const seg = RAHU_KAAL_SEGMENT[dow] ?? 8;
  const gSeg = GULIKA_SEGMENT[dow] ?? 7;
  const ySeg = YAMAGANDA_SEGMENT[dow] ?? 5;
  const segLen = daylightMin / 8;
  const rahuStart = sunriseMinUtc + (seg - 1) * segLen;
  const rahuEnd = rahuStart + segLen;
  const gulikaStart = sunriseMinUtc + (gSeg - 1) * segLen;
  const gulikaEnd = gulikaStart + segLen;
  const yamaStart = sunriseMinUtc + (ySeg - 1) * segLen;
  const yamaEnd = yamaStart + segLen;

  // Brahma Muhurta: 96 minutes to 48 minutes before local sunrise
  const brahmaStart = sunriseMinUtc - 96;
  const brahmaEnd = sunriseMinUtc - 48;

  // Approximate lunar month from sidereal Sun longitude (0° Aries/Mesha ≈ Chaitra/Vaishakha)
  const amantaIdx = Math.floor(sunSid / 30) % 12;
  const amantaMonth = LUNAR_MONTHS[amantaIdx]!;
  const purnimantaIdx = tithiIndex >= 15 ? (amantaIdx + 1) % 12 : amantaIdx;
  const purnimantaMonth = LUNAR_MONTHS[purnimantaIdx]!;

  const solarNoon = (sunriseMinUtc + sunsetMinUtc) / 2;
  const abhijitHalf = daylightMin / 30; // ~24 min each side
  const abhijitStart = solarNoon - abhijitHalf;
  const abhijitEnd = solarNoon + abhijitHalf;

  const specialObservances: string[] = [];
  if (tithiNumber === 11 || tithiNumber === 26) specialObservances.push('Ekadashi');
  if (tithiNumber === 13 || tithiNumber === 28) specialObservances.push('Pradosh Vrat');
  if (tithiNumber === 19) specialObservances.push('Sankashti Chaturthi');
  if (tithiNumber === 15) specialObservances.push('Purnima');
  if (tithiNumber === 30) specialObservances.push('Amavasya');

  return {
    date: dateStr,
    city,
    latitude: lat,
    longitude: lon,
    timezone,
    tithi,
    tithiNumber,
    paksha,
    nakshatra: NAKSHATRA_NAMES[nakshatraIndex]!,
    yoga: YOGA_NAMES[yogaIndex]!,
    karana,
    sunrise: formatUtcMinutesInTz(dateStr, sunriseMinUtc, timezone),
    sunset: formatUtcMinutesInTz(dateStr, sunsetMinUtc, timezone),
    rahuKaal: `${formatUtcMinutesInTz(dateStr, rahuStart, timezone)} – ${formatUtcMinutesInTz(dateStr, rahuEnd, timezone)}`,
    gulikaKaal: `${formatUtcMinutesInTz(dateStr, gulikaStart, timezone)} – ${formatUtcMinutesInTz(dateStr, gulikaEnd, timezone)}`,
    yamaganda: `${formatUtcMinutesInTz(dateStr, yamaStart, timezone)} – ${formatUtcMinutesInTz(dateStr, yamaEnd, timezone)}`,
    brahmaMuhurta: `${formatUtcMinutesInTz(dateStr, brahmaStart, timezone)} – ${formatUtcMinutesInTz(dateStr, brahmaEnd, timezone)}`,
    abhijitMuhurat: `${formatUtcMinutesInTz(dateStr, abhijitStart, timezone)} – ${formatUtcMinutesInTz(dateStr, abhijitEnd, timezone)}`,
    amantaMonth,
    purnimantaMonth,
    weekday,
    specialObservances,
    sourceInfo: 'Jean Meeus Astronomical Ephemeris + Lahiri Ayanamsa (Traditional Approximate Calculation)',
    lastUpdated: new Date().toISOString(),
    isAdminOverride: false,
  };
}
