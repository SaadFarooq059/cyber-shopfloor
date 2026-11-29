import type { StateStorage } from 'zustand/middleware';

/**
 * localStorage wrapper that never throws (private windows, blocked storage, SSR).
 * Browser storage is a convenience only: the app must work without it (CONTRIBUTING.md).
 */
export function createSafeStorage(getStorage: () => Storage | undefined = defaultStorage): StateStorage {
  return {
    getItem(name) {
      try {
        return getStorage()?.getItem(name) ?? null;
      } catch {
        return null;
      }
    },
    setItem(name, value) {
      try {
        getStorage()?.setItem(name, value);
      } catch {
        /* storage unavailable or full: carry on without it */
      }
    },
    removeItem(name) {
      try {
        getStorage()?.removeItem(name);
      } catch {
        /* ignore */
      }
    },
  };
}

function defaultStorage(): Storage | undefined {
  return typeof window === 'undefined' ? undefined : window.localStorage;
}
