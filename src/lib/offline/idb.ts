const DB_NAME = 'nityadham_offline_db';
const DB_VERSION = 2;

export type OfflineStoreName =
  | 'scriptures'
  | 'playlists'
  | 'routines'
  | 'bookmarks'
  | 'reading_history'
  | 'japamala_sessions'
  | 'nitya_entries'
  | 'sankalpas'
  | 'meta';

const STORES: Array<{ name: OfflineStoreName; keyPath: string }> = [
  { name: 'scriptures', keyPath: 'slug' },
  { name: 'playlists', keyPath: 'id' },
  { name: 'routines', keyPath: 'id' },
  { name: 'bookmarks', keyPath: 'id' },
  { name: 'reading_history', keyPath: 'scriptureSlug' },
  { name: 'japamala_sessions', keyPath: 'clientSessionId' },
  { name: 'nitya_entries', keyPath: 'id' },
  { name: 'sankalpas', keyPath: 'id' },
  { name: 'meta', keyPath: 'key' },
];

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) {
        if (!db.objectStoreNames.contains(s.name)) {
          db.createObjectStore(s.name, { keyPath: s.keyPath });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

export async function idbPut<T>(store: OfflineStoreName, value: T): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (err) {
    // Graceful quota / corruption fallback
    console.warn(`[offline:idbPut:${store}]`, err);
    try {
      const key = `${DB_NAME}:${store}`;
      const existing = JSON.parse(localStorage.getItem(key) || '[]');
      localStorage.setItem(key, JSON.stringify([...(Array.isArray(existing) ? existing.slice(-49) : []), value]));
    } catch {
      // storage completely full
    }
  }
}

export async function idbGet<T>(store: OfflineStoreName, key: string): Promise<T | null> {
  try {
    const db = await openDb();
    const res = await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    return null;
  }
}

export async function idbGetAll<T>(store: OfflineStoreName): Promise<T[]> {
  try {
    const db = await openDb();
    const res = await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    return [];
  }
}

export async function idbDelete(store: OfflineStoreName, key: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (err) {
    console.warn(`[offline:idbDelete:${store}]`, err);
  }
}

export async function idbClearAll(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(
        STORES.map((s) => s.name),
        'readwrite'
      );
      for (const s of STORES) {
        tx.objectStore(s.name).clear();
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export async function getStorageEstimate(): Promise<{ usedBytes: number; quotaBytes: number }> {
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return { usedBytes: est.usage ?? 0, quotaBytes: est.quota ?? 0 };
    } catch {
      return { usedBytes: 0, quotaBytes: 0 };
    }
  }
  return { usedBytes: 0, quotaBytes: 0 };
}
