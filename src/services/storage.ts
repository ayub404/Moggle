import { openDB, type IDBPDatabase } from 'idb';
import type { ScanResult } from '../scan';

const DB_NAME = 'facemetric';
const DB_VERSION = 1;
const STORE = 'scans';

const dbPromise: Promise<IDBPDatabase> = openDB(DB_NAME, DB_VERSION, {
  upgrade(db) {
    if (!db.objectStoreNames.contains(STORE)) {
      db.createObjectStore(STORE);
    }
  },
});

export async function saveScan(record: ScanResult): Promise<void> {
  const db = await dbPromise;
  // Explicit key also supports databases created before keyPath was set.
  await db.put(STORE, record, record.id);
}

export async function getScans(): Promise<ScanResult[]> {
  const db = await dbPromise;
  return await db.getAll(STORE);
}

export async function deleteScan(id: string): Promise<void> {
  const db = await dbPromise;
  await db.delete(STORE, id);
}

export async function deleteAllScans(): Promise<void> {
  const db = await dbPromise;
  const tx = db.transaction(STORE, 'readwrite');
  const store = tx.objectStore(STORE);
  await store.clear();
}

export async function clearAllLocalData(): Promise<void> {
  await deleteAllScans();
}
