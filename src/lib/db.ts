import type { PersistedState } from '../types';

const DB_NAME = 'timelarp-local';
const DB_VERSION = 2;
const KV_STORE = 'kv';
const RECORDINGS_STORE = 'recordings';
const TEMP_FRAMES_STORE = 'temp-frames';
const STATE_KEY = 'app-state';

interface StoredRecording {
  id: string;
  blob: Blob;
  mimeType: string;
  updatedAt: string;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  const promise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(KV_STORE)) db.createObjectStore(KV_STORE);
      if (!db.objectStoreNames.contains(RECORDINGS_STORE)) {
        db.createObjectStore(RECORDINGS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(TEMP_FRAMES_STORE)) {
        const store = db.createObjectStore(TEMP_FRAMES_STORE, { keyPath: 'key' });
        store.createIndex('takeId', 'takeId', { unique: false });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error('Could not open local storage.'));
    request.onblocked = () => reject(new Error('Local storage is blocked by another tab.'));
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });
  dbPromise = promise;
  return promise;
}

function promisifyRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction was aborted.'));
  });
}

export async function getStoredState(): Promise<PersistedState | null> {
  const db = await openDatabase();
  const tx = db.transaction(KV_STORE, 'readonly');
  const result = await promisifyRequest<PersistedState | undefined>(tx.objectStore(KV_STORE).get(STATE_KEY));
  return result ?? null;
}

export async function setStoredState(state: PersistedState): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(KV_STORE, 'readwrite');
  tx.objectStore(KV_STORE).put(state, STATE_KEY);
  await transactionDone(tx);
}

export async function putRecordingBlob(id: string, blob: Blob, mimeType: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(RECORDINGS_STORE, 'readwrite');
  const record: StoredRecording = { id, blob, mimeType, updatedAt: new Date().toISOString() };
  tx.objectStore(RECORDINGS_STORE).put(record);
  await transactionDone(tx);
}

export async function getRecordingBlob(
  id: string,
): Promise<{ blob: Blob; mimeType: string } | null> {
  const db = await openDatabase();
  const tx = db.transaction(RECORDINGS_STORE, 'readonly');
  const record = await promisifyRequest<StoredRecording | undefined>(
    tx.objectStore(RECORDINGS_STORE).get(id),
  );
  if (!record) return null;
  return { blob: record.blob, mimeType: record.mimeType };
}

export async function deleteRecordingBlob(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(RECORDINGS_STORE, 'readwrite');
  tx.objectStore(RECORDINGS_STORE).delete(id);
  await transactionDone(tx);
}

export async function putTempFrame(takeId: string, index: number, blob: Blob): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(TEMP_FRAMES_STORE, 'readwrite');
  tx.objectStore(TEMP_FRAMES_STORE).put({ key: `${takeId}:${index}`, takeId, index, blob });
  await transactionDone(tx);
}

export async function getTempFrame(takeId: string, index: number): Promise<Blob | null> {
  const db = await openDatabase();
  const tx = db.transaction(TEMP_FRAMES_STORE, 'readonly');
  const record = await promisifyRequest<{ blob: Blob } | undefined>(
    tx.objectStore(TEMP_FRAMES_STORE).get(`${takeId}:${index}`),
  );
  return record?.blob ?? null;
}

export async function clearTempFrames(takeId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(TEMP_FRAMES_STORE, 'readwrite');
  const store = tx.objectStore(TEMP_FRAMES_STORE);
  const idx = store.index('takeId');
  const keys = await promisifyRequest<IDBValidKey[]>(idx.getAllKeys(takeId));
  for (const key of keys) store.delete(key);
  await transactionDone(tx);
}

export async function clearAllLocalData(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([KV_STORE, RECORDINGS_STORE, TEMP_FRAMES_STORE], 'readwrite');
  tx.objectStore(KV_STORE).clear();
  tx.objectStore(RECORDINGS_STORE).clear();
  tx.objectStore(TEMP_FRAMES_STORE).clear();
  await transactionDone(tx);
}

export async function listRecordingIds(): Promise<string[]> {
  const db = await openDatabase();
  const tx = db.transaction(RECORDINGS_STORE, 'readonly');
  const keys = await promisifyRequest<IDBValidKey[]>(tx.objectStore(RECORDINGS_STORE).getAllKeys());
  return keys.map(String);
}
