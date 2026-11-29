'use client';

/**
 * Trainer mode: whether an effect is still playing on the projector. Set by the effects stage, read by the
 * presenter so → waits for the effect to finish. Tiny on purpose (no dependencies).
 */
import { useSyncExternalStore } from 'react';

let busy = false;
const listeners = new Set<() => void>();

export function setFxBusy(b: boolean): void {
  if (b === busy) return;
  busy = b;
  listeners.forEach((l) => l());
}
export function fxBusyNow(): boolean {
  return busy;
}
export function useFxBusy(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => busy,
    () => false,
  );
}
