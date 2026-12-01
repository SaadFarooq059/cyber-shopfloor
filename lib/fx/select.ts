/**
 * Effect targets ("selectors") for scenario fx cues. Like scenario tokens (SPEC §6.4) they never name a company,
 * person or supplier: they pick things by zone type, asset category or cast role, so a cue works for every model.
 *
 *   asset:<zoneType|any>:<category[+category…]|any>[:all|:<n>]   e.g. asset:office:IT, asset:production:OT:all
 *   supplier:<supplierKind>                                       e.g. supplier:materialsSupplier
 *   person:<role|board>                                           e.g. person:manager
 *   people:<zoneType>                                             everyone working in that area
 *   zone:<zoneType>                                               the middle of that area
 *   router | internet | carpark | gate                            the site router, the internet, the car park, the site gate
 *
 * No Zod here: the client resolves selectors, the schema only validates them.
 */
import { ASSET_CATEGORIES, ROLE_KEYS, SUPPLIER_KINDS, ZONE_TYPES } from '@/lib/schema/keys';
import type { AssetCategory, RoleKey, SupplierKind, ZoneType } from '@/lib/schema/common';

export type Selector =
  | { kind: 'asset'; zone: ZoneType | 'any'; categories: AssetCategory[] | 'any'; pick: 'first' | 'all' | number }
  | { kind: 'supplier'; key: SupplierKind }
  | { kind: 'person'; key: RoleKey | 'board' }
  | { kind: 'people'; zone: ZoneType }
  | { kind: 'zone'; zone: ZoneType }
  | { kind: 'router' }
  | { kind: 'internet' }
  | { kind: 'carpark' }
  | { kind: 'gate' };

const isZone = (s: string): s is ZoneType => (ZONE_TYPES as readonly string[]).includes(s);
const isCat = (s: string): s is AssetCategory => (ASSET_CATEGORIES as readonly string[]).includes(s);

/** Parses a selector string. Returns null if it isn't valid. */
export function parseSelector(raw: string): Selector | null {
  const s = raw.trim();
  if (s === 'router' || s === 'internet' || s === 'carpark' || s === 'gate') return { kind: s };
  const parts = s.split(':');
  const [head, a, b, c] = parts;
  switch (head) {
    case 'asset': {
      if (parts.length < 3 || parts.length > 4 || !a || !b) return null;
      if (a !== 'any' && !isZone(a)) return null;
      let categories: AssetCategory[] | 'any' = 'any';
      if (b !== 'any') {
        const list = b.split('+');
        if (!list.every(isCat)) return null;
        categories = list as AssetCategory[];
      }
      let pick: 'first' | 'all' | number = 'first';
      if (c !== undefined) {
        if (c === 'all') pick = 'all';
        else if (/^[1-9]\d*$/.test(c)) pick = Number(c);
        else return null;
      }
      return { kind: 'asset', zone: a as ZoneType | 'any', categories, pick };
    }
    case 'supplier':
      return parts.length === 2 && a && (SUPPLIER_KINDS as readonly string[]).includes(a) ? { kind: 'supplier', key: a as SupplierKind } : null;
    case 'person':
      return parts.length === 2 && a && (a === 'board' || (ROLE_KEYS as readonly string[]).includes(a)) ? { kind: 'person', key: a as RoleKey | 'board' } : null;
    case 'people':
      return parts.length === 2 && a && isZone(a) ? { kind: 'people', zone: a } : null;
    case 'zone':
      return parts.length === 2 && a && isZone(a) ? { kind: 'zone', zone: a } : null;
    default:
      return null;
  }
}
