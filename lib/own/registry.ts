'use client';

/**
 * The user's own companies on this device (SPEC §19), shared by every page: read from IndexedDB once after the
 * first render, then kept in memory. If storage isn't available, saved models last for this visit only and the UI
 * says so (export to keep them).
 */
import { useSyncExternalStore } from 'react';
import { dbAll, dbClear, dbDelete, dbPut } from './db';
import { looksLikeRecord, type OwnRecord } from './types';
import { useProgress } from '@/lib/store/progress';

export type OwnState = { status: 'idle' | 'loading' | 'ready' | 'unavailable'; records: OwnRecord[] };

let state: OwnState = { status: 'idle', records: [] };
const listeners = new Set<() => void>();
const emit = (next: Partial<OwnState>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

export function loadOwnCompanies(): void {
  if (state.status !== 'idle') return;
  emit({ status: 'loading' });
  void dbAll().then((rows) => {
    if (rows === null) return emit({ status: 'unavailable' });
    const records = rows.filter(looksLikeRecord).sort((a, b) => a.company.name.localeCompare(b.company.name));
    emit({ status: 'ready', records });
  });
}

/** Saves (or replaces) a record. Returns whether it was stored on the device (false: kept for this visit only). */
export async function saveOwnRecord(record: OwnRecord): Promise<boolean> {
  const stored = state.status === 'unavailable' ? false : await dbPut(record);
  const records = [...state.records.filter((r) => r.id !== record.id), record].sort((a, b) => a.company.name.localeCompare(b.company.name));
  emit({ records, ...(stored ? {} : { status: 'unavailable' as const }) });
  return stored;
}

export async function deleteOwnRecord(id: string): Promise<void> {
  await dbDelete(id);
  emit({ records: state.records.filter((r) => r.id !== id) });
  useProgress.getState().resetCompany(id);
  if (useProgress.getState().companyId === id) useProgress.setState({ companyId: null });
}

/** "Delete all my data": every own company, its progress, report edits and Danzell notes on this device. */
export async function deleteAllMyData(): Promise<void> {
  await dbClear();
  emit({ records: [] });
  useProgress.getState().forgetOwnCompanies();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const SERVER: OwnState = { status: 'idle', records: [] };

export function useOwnState(): OwnState {
  return useSyncExternalStore(subscribe, () => state, () => SERVER);
}
