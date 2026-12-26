import { AppSettings, DEFAULT_SETTINGS, LexicalEntry, SongProject } from '../types/barcode';

/**
 * Reliable IndexedDB persistence layer for BARCODE.
 * Separates lightweight project JSON documents from heavy binary audio blobs
 * so dashboard listing stays instant even with dozens of WAV beats.
 *
 * Schema ready for future cloud sync (every project carries id, updatedAt, syncVersion).
 */

const DB_NAME = 'barcode_studio_db';
const DB_VERSION = 1;

const STORE_PROJECTS = 'projects';
const STORE_AUDIO = 'audioBlobs';
const STORE_CUSTOM_LEXICON = 'customLexicon';
const STORE_SETTINGS = 'settings';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        const store = db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CUSTOM_LEXICON)) {
        db.createObjectStore(STORE_CUSTOM_LEXICON, { keyPath: 'normalized' });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open local database.'));
  });
  return dbPromise;
}

function txDone<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Database operation failed.'));
  });
}

// === Projects ===

export async function listProjects(): Promise<SongProject[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_PROJECTS, 'readonly');
  const all = await txDone<SongProject[]>(tx.objectStore(STORE_PROJECTS).getAll());
  return all.sort(
    (a, b) => new Date(b.lastOpenedAt || b.updatedAt).getTime() - new Date(a.lastOpenedAt || a.updatedAt).getTime()
  );
}

export async function getProject(id: string): Promise<SongProject | undefined> {
  const db = await openDb();
  const tx = db.transaction(STORE_PROJECTS, 'readonly');
  return txDone<SongProject | undefined>(tx.objectStore(STORE_PROJECTS).get(id));
}

export async function saveProject(project: SongProject): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_PROJECTS, 'readwrite');
  await txDone(tx.objectStore(STORE_PROJECTS).put(project));
}

export async function deleteProject(id: string, audioId?: string | null): Promise<void> {
  const db = await openDb();
  const storeNames = audioId ? [STORE_PROJECTS, STORE_AUDIO] : [STORE_PROJECTS];
  const tx = db.transaction(storeNames, 'readwrite');
  tx.objectStore(STORE_PROJECTS).delete(id);
  if (audioId) {
    tx.objectStore(STORE_AUDIO).delete(audioId);
  }
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete project.'));
  });
}

// === Audio Blobs ===

interface StoredAudio {
  id: string;
  blob: Blob;
  savedAt: string;
}

export async function saveAudioBlob(audioId: string, blob: Blob): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_AUDIO, 'readwrite');
  const record: StoredAudio = {
    id: audioId,
    blob,
    savedAt: new Date().toISOString(),
  };
  await txDone(tx.objectStore(STORE_AUDIO).put(record));
}

export async function getAudioBlob(audioId: string): Promise<Blob | null> {
  const db = await openDb();
  const tx = db.transaction(STORE_AUDIO, 'readonly');
  const rec = await txDone<StoredAudio | undefined>(tx.objectStore(STORE_AUDIO).get(audioId));
  return rec?.blob ?? null;
}

export async function deleteAudioBlob(audioId: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_AUDIO, 'readwrite');
  await txDone(tx.objectStore(STORE_AUDIO).delete(audioId));
}

// === Custom Lexicon ===

export async function listCustomLexicon(): Promise<LexicalEntry[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_CUSTOM_LEXICON, 'readonly');
  return txDone<LexicalEntry[]>(tx.objectStore(STORE_CUSTOM_LEXICON).getAll());
}

export async function saveCustomLexiconEntry(entry: LexicalEntry): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_CUSTOM_LEXICON, 'readwrite');
  await txDone(tx.objectStore(STORE_CUSTOM_LEXICON).put(entry));
}

export async function deleteCustomLexiconEntry(normalized: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_CUSTOM_LEXICON, 'readwrite');
  await txDone(tx.objectStore(STORE_CUSTOM_LEXICON).delete(normalized));
}

// === App Settings ===

export async function loadSettings(): Promise<AppSettings> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_SETTINGS, 'readonly');
    const rec = await txDone<{ key: string; value: AppSettings } | undefined>(
      tx.objectStore(STORE_SETTINGS).get('global')
    );
    if (!rec?.value) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...rec.value };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_SETTINGS, 'readwrite');
  await txDone(tx.objectStore(STORE_SETTINGS).put({ key: 'global', value: settings }));
}

// === Flag to prevent re-seeding starter project after user deletes everything ===

export async function hasInitializedStarter(): Promise<boolean> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_SETTINGS, 'readonly');
    const rec = await txDone<{ key: string; value: boolean } | undefined>(
      tx.objectStore(STORE_SETTINGS).get('starterInitialized')
    );
    return Boolean(rec?.value);
  } catch {
    return false;
  }
}

export async function markStarterInitialized(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_SETTINGS, 'readwrite');
  await txDone(tx.objectStore(STORE_SETTINGS).put({ key: 'starterInitialized', value: true }));
}

/** Wipe all local BARCODE data (used from Settings) */
export async function clearAllLocalData(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(
    [STORE_PROJECTS, STORE_AUDIO, STORE_CUSTOM_LEXICON, STORE_SETTINGS],
    'readwrite'
  );
  tx.objectStore(STORE_PROJECTS).clear();
  tx.objectStore(STORE_AUDIO).clear();
  tx.objectStore(STORE_CUSTOM_LEXICON).clear();
  tx.objectStore(STORE_SETTINGS).clear();
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to clear local storage.'));
  });
}
