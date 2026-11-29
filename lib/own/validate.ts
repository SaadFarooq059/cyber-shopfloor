/**
 * Friendly checks on a draft before it goes to the adapter (which would otherwise quietly fill gaps). Messages are
 * written for non-technical users and name the item. Pure, no Zod.
 */
import type { Draft } from './types';

export type DraftProblem = { step: 'about' | 'zones' | 'assets' | 'people' | 'suppliers' | 'data'; message: string };

export function draftProblems(d: Draft): DraftProblem[] {
  const out: DraftProblem[] = [];
  const add = (step: DraftProblem['step'], message: string) => out.push({ step, message });
  if (!d.name.trim()) add('about', 'Give your company a name (it stays on this device).');
  if (d.headcount !== undefined && !(d.headcount > 0)) add('about', 'Number of staff must be more than 0.');
  if (!d.zones.length) add('zones', 'Add at least one area, for example "Office" or "Production floor".');

  const dup = (step: DraftProblem['step'], what: string, names: string[]) => {
    const seen = new Set<string>();
    for (const n of names.map((x) => x.trim().toLowerCase()).filter(Boolean)) {
      if (seen.has(n)) add(step, `Two ${what} are called "${n}": give each a different name.`);
      seen.add(n);
    }
  };
  dup('zones', 'areas', d.zones.map((z) => z.name));
  dup('assets', 'devices or services', d.assets.map((a) => a.name));
  dup('suppliers', 'suppliers', d.suppliers.map((s) => s.name));

  const zones = new Set(d.zones.map((z) => z.id));
  const people = new Set(d.people.map((p) => p.id));
  const suppliers = new Set(d.suppliers.map((s) => s.id));
  const assets = new Set(d.assets.map((a) => a.id));
  d.zones.forEach((z, i) => !z.name.trim() && add('zones', `Area ${i + 1} needs a name.`));
  d.assets.forEach((a, i) => {
    const label = a.name.trim() ? `"${a.name.trim()}"` : `Device ${i + 1}`;
    if (!a.name.trim()) add('assets', `${label} needs a name.`);
    if (!zones.has(a.zoneId)) add('assets', `${label}: choose which area it is in.`);
    if (a.units !== undefined && !(a.units >= 1 && a.units <= 50)) add('assets', `${label}: "how many" must be between 1 and 50.`);
    if (a.ownerId && !people.has(a.ownerId)) add('assets', `${label}: the owner is no longer in your list of people.`);
    a.supplierIds?.forEach((s) => !suppliers.has(s) && add('assets', `${label}: a supplier it uses is no longer in your list.`));
  });
  d.people.forEach((p, i) => {
    if (!p.jobTitle.trim()) add('people', `Person ${i + 1} needs a job title.`);
    if (!zones.has(p.zoneId)) add('people', `${p.jobTitle.trim() || `Person ${i + 1}`}: choose which area they work in.`);
  });
  d.suppliers.forEach((s, i) => {
    if (!s.name.trim()) add('suppliers', `Supplier ${i + 1} needs a name.`);
    if (!s.service.trim()) add('suppliers', `${s.name.trim() || `Supplier ${i + 1}`}: say what they do for you.`);
  });
  d.data.forEach((x, i) => {
    if (!x.name.trim()) add('data', `Data item ${i + 1} needs a name.`);
    x.storedOn.forEach((a) => !assets.has(a) && add('data', `"${x.name.trim() || `Data item ${i + 1}`}": a device it is stored on is no longer in your list.`));
  });
  return out;
}
