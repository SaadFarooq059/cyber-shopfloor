/**
 * Content overrides (SPEC §6.3 companion).
 *
 * Supplied company JSON in content/source/ is never edited by hand. When its wording must change (for example
 * to match a new Cyber Essentials requirements version), the change goes in content/overrides/<companyId>.json
 * and is applied by `npm run import:companies`. Every applied change is listed in CONTENT_REVIEW.md.
 *
 * Format: a partial copy of the company where arrays of items with ids are written as objects keyed by id.
 *   { "assets": { "a-m365": { "findings": { "f-mfa": { "fixOptions": { "x2": { "verdict": "ineffective" } } } } } } }
 */
type Json = unknown;

const isObj = (v: Json): v is Record<string, Json> => !!v && typeof v === 'object' && !Array.isArray(v);

export function applyOverrides<T>(target: T, overrides: Json, path = ''): { result: T; applied: string[] } {
  const applied: string[] = [];
  const merge = (base: Json, patch: Json, at: string): Json => {
    if (Array.isArray(base) && isObj(patch)) {
      // Array of items with ids: patch keyed by id.
      const out = base.map((item) => {
        if (isObj(item) && typeof item.id === 'string' && item.id in patch) return merge(item, patch[item.id], `${at}[${item.id}]`);
        return item;
      });
      for (const id of Object.keys(patch)) {
        if (!base.some((item) => isObj(item) && item.id === id)) throw new Error(`override ${at}: no item with id "${id}"`);
      }
      return out;
    }
    if (isObj(base) && isObj(patch)) {
      const out: Record<string, Json> = { ...base };
      for (const [k, v] of Object.entries(patch)) {
        if (k === '_note') continue;
        out[k] = k in base ? merge(base[k], v, `${at}.${k}`) : (applied.push(`${at}.${k} added`), v);
      }
      return out;
    }
    if (JSON.stringify(base) !== JSON.stringify(patch)) applied.push(`${at}: ${JSON.stringify(base)} → ${JSON.stringify(patch)}`);
    return patch;
  };
  return { result: merge(target, overrides, path || 'company') as T, applied };
}
