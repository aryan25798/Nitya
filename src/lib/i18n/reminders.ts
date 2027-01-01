import { DEFAULT_LANGUAGE, normalizeLanguage, type AppLanguage } from './types';

export const REMINDER_MESSAGES: Record<
  AppLanguage,
  {
    morningPrayer: string;
    eveningPrayer: string;
    generalPrayer: (title: string) => string;
    icsDescription: string;
    festivalPrep: (name: string) => string;
  }
> = {
  hi: {
    morningPrayer: 'आपकी सुबह की पूजा का समय हो गया है।',
    eveningPrayer: 'आपकी संध्या आरती और प्रार्थना का समय हो गया है।',
    generalPrayer: (title) => `आपकी प्रार्थना "${title}" का समय हो गया है।`,
    icsDescription: 'नित्यधाम डिजिटल पूजा घर से दैनिक प्रार्थना अनुस्मारक।',
    festivalPrep: (name) => `कल: ${name} — पूजा सामग्री एवं व्रत की तैयारी करें।`,
  },
  hinglish: {
    morningPrayer: 'Aapki morning puja ka time ho gaya hai.',
    eveningPrayer: 'Aapki evening aarti aur prayer ka time ho gaya hai.',
    generalPrayer: (title) => `Aapki "${title}" prayer ka time ho gaya hai.`,
    icsDescription: 'NityaDham Digital Pooja Ghar se daily prayer reminder.',
    festivalPrep: (name) => `Kal: ${name} — samagri aur vrat ki taiyari karein.`,
  },
  en: {
    morningPrayer: "It's time for your morning prayer.",
    eveningPrayer: "It's time for your evening prayer.",
    generalPrayer: (title) => `It's time for your scheduled prayer: ${title}.`,
    icsDescription: 'Daily prayer reminder from NityaDham Digital Pooja Ghar.',
    festivalPrep: (name) => `Tomorrow: ${name} — prepare samagri and vrat items.`,
  },
  sa: {
    morningPrayer: 'प्रातःपूजायाः समयः अभवत्।',
    eveningPrayer: 'सायंकालीनपूजायाः समयः अभवत्।',
    generalPrayer: (title) => `"${title}" प्रार्थनायाः समयः अभवत्।`,
    icsDescription: 'नित्यधाम डिजिटलपूजागृहात् दैनिकप्रार्थनास्मरणम्।',
    festivalPrep: (name) => `श्वः: ${name} — पूजसामग्रीं व्रतसामग्रीं च सज्जीकुरुत।`,
  },
};

export function getLocalizedReminderMessage(
  title: string,
  timeOfDay: string,
  language?: string | null
): string {
  const lang = normalizeLanguage(language, DEFAULT_LANGUAGE);
  const tpl = REMINDER_MESSAGES[lang];
  const hour = Number((timeOfDay || '07:00').split(':')[0]);
  const lower = title.toLowerCase();
  if (lower.includes('morning') || lower.includes('pratah') || lower.includes('सुबह') || lower.includes('प्रातः') || (Number.isFinite(hour) && hour >= 4 && hour < 11)) {
    return tpl.morningPrayer;
  }
  if (lower.includes('evening') || lower.includes('sandhya') || lower.includes('संध्या') || lower.includes('शाम') || (Number.isFinite(hour) && hour >= 17 && hour < 21)) {
    return tpl.eveningPrayer;
  }
  return tpl.generalPrayer(title);
}
