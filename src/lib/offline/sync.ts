import { idbGetAll } from './idb';

export interface GuestPlaylistPayload {
  id: string;
  name: string;
  collectionType: string;
  items: Array<{ scriptureSlug: string; titleSnapshot: string; position: number; repeatCount?: number }>;
  updatedAt?: string;
}

export interface GuestRoutinePayload {
  id: string;
  name: string;
  scheduleType: string;
  scheduledTime?: string;
  steps: Array<{ title: string; stepType: string; scriptureSlug?: string; durationMinutes?: number; position: number }>;
  updatedAt?: string;
}

export interface GuestBookmarkPayload {
  id: string;
  scriptureSlug: string;
  verseNumber?: number | null;
  note?: string;
}

export interface GuestJapamalaSessionPayload {
  clientSessionId: string;
  mantraName: string;
  beadCount: number;
  completedMalas: number;
  durationSeconds: number;
  sessionDate: string;
}

export async function syncGuestDataToCloud(): Promise<{
  ok: boolean;
  merged?: Record<string, number>;
  error?: string;
}> {
  const [playlists, routines, bookmarks, japamalaSessions] = await Promise.all([
    idbGetAll<GuestPlaylistPayload>('playlists'),
    idbGetAll<GuestRoutinePayload>('routines'),
    idbGetAll<GuestBookmarkPayload>('bookmarks'),
    idbGetAll<GuestJapamalaSessionPayload>('japamala_sessions'),
  ]);

  const res = await fetch('/api/sync/merge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ playlists, routines, bookmarks, japamalaSessions }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    return { ok: false, error: data.error || 'Sync failed' };
  }

  const data = await res.json();
  return { ok: true, merged: data.merged };
}
