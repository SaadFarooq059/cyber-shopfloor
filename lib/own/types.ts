/**
 * "Your own company" (SPEC §19): the draft the user edits (guided form, spreadsheet or JSON import all produce it)
 * and the record saved on their device. No Zod here: these types load on every page (the company picker).
 */
import type { AssetCategory, RoleKey, SupplierKind, ZoneType } from '@/lib/schema/common';
import type { Company, DataAsset, Supplier } from '@/lib/schema/company';

export type DraftZone = { id: string; name: string; type: ZoneType; description?: string };
export type DraftAsset = {
  id: string;
  name: string;
  zoneId: string;
  category: AssetCategory;
  description?: string;
  internetConnected: boolean;
  /** How many of them (e.g. 6 office PCs); 1 if missing. */
  units?: number;
  ownerId?: string;
  supplierIds?: string[];
};
export type DraftPerson = { id: string; jobTitle: string; name?: string; role: RoleKey; zoneId: string; isBoardLevel?: boolean };
export type DraftSupplier = { id: string; name: string; kind: SupplierKind; service: string; access: Supplier['access'] };
export type DraftData = { id: string; name: string; type: DataAsset['type']; storedOn: string[] };

export type Draft = {
  name: string;
  description?: string;
  location?: string;
  headcount?: number;
  zones: DraftZone[];
  assets: DraftAsset[];
  people: DraftPerson[];
  suppliers: DraftSupplier[];
  data: DraftData[];
};

export type Answer = 'yes' | 'no' | 'unsure';
/** assetId → question id → answer. */
export type Readiness = Record<string, Record<string, Answer>>;

export const OWN_KIND = 'cyber-shopfloor-own-company';
export const OWN_VERSION = 1;

/** What is saved on the device (IndexedDB) and what Export writes. */
export type OwnRecord = {
  kind: typeof OWN_KIND;
  version: typeof OWN_VERSION;
  id: string;
  savedAt: string;
  draft: Draft;
  readiness: Readiness;
  /** The built model, cached so other pages don't need the adapter or Zod. Rebuilt on every save. */
  company: Company;
};

export function emptyDraft(): Draft {
  return { name: '', zones: [], assets: [], people: [], suppliers: [], data: [] };
}

/** Light shape check for records read back from the device (they were fully validated when saved). */
export function looksLikeRecord(v: unknown): v is OwnRecord {
  if (!v || typeof v !== 'object') return false;
  const r = v as Partial<OwnRecord>;
  const c = r.company as Partial<Company> | undefined;
  return (
    r.kind === OWN_KIND &&
    r.version === OWN_VERSION &&
    typeof r.id === 'string' &&
    r.id.startsWith('my-') &&
    !!c &&
    c.id === r.id &&
    c.isFictional === false &&
    Array.isArray(c.zones) &&
    Array.isArray(c.assets) &&
    Array.isArray(c.people) &&
    Array.isArray(c.suppliers) &&
    Array.isArray(c.dataAssets)
  );
}
