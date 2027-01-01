/**
 * Zero-cost RFC 5545 .ics calendar event generator for daily prayer reminders
 * and festival / Ekadashi preparation alarms. Works completely offline across
 * iOS, Android, Google Calendar, Outlook, and Apple Calendar.
 */

function escapeIcsText(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

import { REMINDER_MESSAGES } from '@/lib/i18n/reminders';
import { DEFAULT_LANGUAGE, normalizeLanguage, type AppLanguage } from '@/lib/i18n/types';

export function buildDailyPrayerIcs(input: {
  title: string;
  timeOfDay: string; // HH:MM
  description?: string;
  language?: AppLanguage;
}): string {
  const lang = normalizeLanguage(input.language, DEFAULT_LANGUAGE);
  const msgs = REMINDER_MESSAGES[lang];
  const [hhStr, mmStr] = input.timeOfDay.split(':');
  const hh = Number(hhStr) || 7;
  const mm = Number(mmStr) || 0;
  const now = new Date();
  const datePart = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;
  const dtStart = `${datePart}T${pad2(hh)}${pad2(mm)}00`;
  const endHour = hh + (mm + 15 >= 60 ? 1 : 0);
  const endMin = (mm + 15) % 60;
  const dtEnd = `${datePart}T${pad2(endHour % 24)}${pad2(endMin)}00`;
  const uid = `nityadham-daily-${Date.now()}@nityadham.app`;
  const stamp = `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(now.getUTCDate())}T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(now.getUTCSeconds())}Z`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NityaDham//Digital Pooja Ghar//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:${escapeIcsText(input.title)}`,
    `DESCRIPTION:${escapeIcsText(input.description || msgs.icsDescription)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT5M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(input.title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function buildFestivalPrepIcs(input: {
  name: string;
  festivalDate: string; // YYYY-MM-DD
  description?: string;
  language?: AppLanguage;
}): string {
  const lang = normalizeLanguage(input.language, DEFAULT_LANGUAGE);
  const msgs = REMINDER_MESSAGES[lang];
  const [y, m, d] = input.festivalDate.split('-').map(Number);
  const dtStart = `${y}${pad2(m || 1)}${pad2(d || 1)}`;
  const nextDay = new Date(Date.UTC(y || 2027, (m || 1) - 1, (d || 1) + 1));
  const dtEnd = `${nextDay.getUTCFullYear()}${pad2(nextDay.getUTCMonth() + 1)}${pad2(nextDay.getUTCDate())}`;
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(now.getUTCDate())}T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(now.getUTCSeconds())}Z`;
  const uid = `nityadham-fest-${dtStart}-${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '')}@nityadham.app`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NityaDham//Digital Pooja Ghar//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${dtStart}`,
    `DTEND;VALUE=DATE:${dtEnd}`,
    `SUMMARY:${escapeIcsText(input.name)}`,
    `DESCRIPTION:${escapeIcsText(input.description || 'Sacred observance from NityaDham Calendar.')}`,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(msgs.festivalPrep(input.name))}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadIcsFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
