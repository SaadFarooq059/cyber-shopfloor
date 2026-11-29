'use client';

/**
 * On-device storage for own companies (SPEC §19): IndexedDB, every call wrapped so the app works without it
 * (private windows, blocked storage). Nothing here ever touches the network.
 */
import type { OwnRecord } from './types';

const DB = 'cyber-shopfloor';
const STORE = 'own-companies';

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return open().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) return resolve(null);
        try {
          const tx = db.transaction(STORE, mode);
          const req = fn(tx.objectStore(STORE));
          tx.oncomplete = () => {
            db.close();
            resolve(req.result ?? null);
          };
          tx.onerror = tx.onabort = () => {
            db.close();
            resolve(null);
          };
        } catch {
          db.close();
          resolve(null);
        }
      }),
  );
}

/** All saved records, or null if storage isn't available. */
export const dbAll = () => run<unknown[]>('readonly', (s) => s.getAll());
/** True if saved. */
export const dbPut = (r: OwnRecord) => run('readwrite', (s) => s.put(r)).then((v) => v !== null);
export const dbDelete = (id: string) => run('readwrite', (s) => s.delete(id)).then(() => undefined);
export const dbClear = () => run('readwrite', (s) => s.clear()).then(() => undefined);
