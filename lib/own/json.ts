/**
 * Export and import of an own company as JSON (SPEC §19.1). Import validates the draft and answers with Zod and
 * rebuilds the company from them (the saved company in the file is never trusted). Loaded only when used.
 */
import { z } from 'zod';
import { ASSET_CATEGORIES, DATA_TYPES, ROLE_KEYS, SUPPLIER_ACCESS, SUPPLIER_KINDS, ZONE_TYPES } from '@/lib/schema/keys';
import type { OwnContent } from '@/lib/schema/own';
import { buildOwn, type BuildResult } from './build';
import { OWN_KIND, type Draft, type Readiness } from './types';

const Str = z.string().trim();
const Id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/);
const DraftSchema = z.object({
  name: Str,
  description: Str.optional(),
  location: Str.optional(),
  headcount: z.number().int().positive().optional(),
  zones: z.array(z.object({ id: Id, name: Str, type: z.enum(ZONE_TYPES), description: Str.optional() })),
  assets: z.array(
    z.object({
      id: Id,
      name: Str,
      zoneId: Id,
      category: z.enum(ASSET_CATEGORIES),
      description: Str.optional(),
      internetConnected: z.boolean(),
      units: z.number().int().min(1).max(50).optional(),
      ownerId: Id.optional(),
      supplierIds: z.array(Id).optional(),
    }),
  ),
  people: z.array(z.object({ id: Id, jobTitle: Str, name: Str.optional(), role: z.enum(ROLE_KEYS), zoneId: Id, isBoardLevel: z.boolean().optional() })),
  suppliers: z.array(z.object({ id: Id, name: Str, kind: z.enum(SUPPLIER_KINDS), service: Str, access: z.enum(SUPPLIER_ACCESS) })),
  data: z.array(z.object({ id: Id, name: Str, type: z.enum(DATA_TYPES), storedOn: z.array(Id) })),
});
const FileSchema = z.object({
  kind: z.literal(OWN_KIND, { error: 'This isn\'t a company file exported from the simulator.' }),
  version: z.literal(1, { error: 'This file was made by a newer version of the simulator.' }),
  id: z.string().optional(),
  draft: DraftSchema,
  readiness: z.record(z.string(), z.record(z.string(), z.enum(['yes', 'no', 'unsure']))).default({}),
});

/** Parses an exported file. Keeps its id if that id isn't already used for a different company on this device. */
export function importOwnJson(text: string, own: Pick<OwnContent, 'questions' | 'unsure'>, takenIds: string[]): BuildResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["This file isn't valid JSON. Choose a file exported from this page."] };
  }
  const parsed = FileSchema.safeParse(raw);
  if (!parsed.success) {
    const top = parsed.error.issues.find((i) => i.path[0] === 'kind' || i.path[0] === 'version');
    if (top) return { ok: false, errors: [top.message] };
    return { ok: false, errors: parsed.error.issues.slice(0, 8).map((i) => `${i.path.join(' › ') || 'file'}: ${i.message}`) };
  }
  const { draft, readiness } = parsed.data as { draft: Draft; readiness: Readiness };
  return buildOwn(draft, readiness, own, { takenIds });
}
