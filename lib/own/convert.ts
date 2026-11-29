/**
 * Draft + readiness answers → the company template shape the adapter maps (SPEC §6.3), so own companies go through
 * exactly the same mapping and validation as supplied models. Pure, no Zod.
 */
import type { OwnContent } from '@/lib/schema/own';
import { findingsFor } from './readiness';
import type { Draft, Readiness } from './types';

export function draftToTemplate(draft: Draft, readiness: Readiness, own: Pick<OwnContent, 'questions' | 'unsure'>): Record<string, unknown> {
  return {
    name: draft.name.trim(),
    ...(draft.description?.trim() ? { description: draft.description.trim() } : {}),
    ...(draft.location?.trim() ? { location: draft.location.trim() } : {}),
    ...(draft.headcount && draft.headcount > 0 ? { headcount: draft.headcount } : {}),
    zones: draft.zones.map((z) => ({ id: z.id, type: z.type, name: z.name.trim(), ...(z.description?.trim() ? { description: z.description.trim() } : {}) })),
    assets: draft.assets.map((a) => {
      const units = a.units && a.units > 1 ? Math.min(50, Math.round(a.units)) : 1;
      return {
        id: a.id,
        zoneId: a.zoneId,
        // "(x6)" is how models record how many there are (Module C samples units).
        name: units > 1 ? `${a.name.trim()} (x${units})` : a.name.trim(),
        category: a.category,
        ...(a.description?.trim() ? { description: a.description.trim() } : {}),
        internetConnected: a.internetConnected,
        ...(a.ownerId ? { owner: a.ownerId } : {}),
        ...(a.supplierIds?.length ? { suppliers: a.supplierIds } : {}),
        findings: findingsFor(a.category, readiness[a.id], own),
      };
    }),
    people: draft.people.map((p) => ({
      id: p.id,
      // Names are optional: the job title stands in, so scenarios read naturally either way.
      name: p.name?.trim() || p.jobTitle.trim(),
      jobTitle: p.jobTitle.trim(),
      role: p.role,
      zoneId: p.zoneId,
      ...(p.isBoardLevel ? { isBoardLevel: true } : {}),
    })),
    suppliers: draft.suppliers.map((s) => ({ id: s.id, kind: s.kind, name: s.name.trim(), service: s.service.trim(), access: s.access })),
    data: draft.data.map((d) => ({ id: d.id, name: d.name.trim(), type: d.type, storedOn: d.storedOn })),
  };
}

/** Next free id with a prefix ("z-3"), for items added in the form or from a spreadsheet. */
export function nextId(prefix: string, taken: { id: string }[]): string {
  const used = new Set(taken.map((t) => t.id));
  let n = taken.length + 1;
  while (used.has(`${prefix}-${n}`)) n++;
  return `${prefix}-${n}`;
}
