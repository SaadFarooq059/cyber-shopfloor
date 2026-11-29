import { z } from 'zod';

import {
  ASSET_CATEGORIES,
  CONTROL_KEYS,
  IMPACT_KEYS,
  ROLE_KEYS,
  SCOPE_HINTS,
  SUPPLIER_KINDS,
  ZONE_TYPES,
} from './keys';

export { ASSET_CATEGORIES, CONTROL_KEYS, IMPACT_KEYS, ROLE_KEYS, SCOPE_HINTS, SUPPLIER_KINDS, ZONE_TYPES };

export const ImpactKey = z.enum(IMPACT_KEYS);
export const ControlKey = z.enum(CONTROL_KEYS);
export const RoleKey = z.enum(ROLE_KEYS);
export const AssetCategory = z.enum(ASSET_CATEGORIES);
export const ScopeHint = z.enum(SCOPE_HINTS);
export const ZoneType = z.enum(ZONE_TYPES);
export const SupplierKind = z.enum(SUPPLIER_KINDS);

export type ImpactKey = z.infer<typeof ImpactKey>;
export type ControlKey = z.infer<typeof ControlKey>;
export type RoleKey = z.infer<typeof RoleKey>;
export type AssetCategory = z.infer<typeof AssetCategory>;
export type ScopeHint = z.infer<typeof ScopeHint>;
export type ZoneType = z.infer<typeof ZoneType>;
export type SupplierKind = z.infer<typeof SupplierKind>;

/** Non-empty, trimmed text. */
export const Text = z.string().trim().min(1);
/** Content ids: letters, digits, dash, underscore. */
export const Id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, 'ids may contain letters, digits, - and _ only');

/** Adds an issue for every id that appears more than once. */
export function checkUnique(
  ctx: z.RefinementCtx,
  items: { id: string }[],
  path: (string | number)[],
  label: string,
): void {
  const seen = new Set<string>();
  items.forEach((item, i) => {
    if (seen.has(item.id)) {
      ctx.addIssue({ code: 'custom', path: [...path, i, 'id'], message: `duplicate ${label} id "${item.id}"` });
    }
    seen.add(item.id);
  });
}
