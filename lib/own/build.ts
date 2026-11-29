/**
 * Builds the user's own company from a draft (SPEC §19): friendly draft checks, then the same company adapter and
 * Zod validation as supplied models (own mode). Loaded only on the "Your own company" pages (pulls in Zod).
 */
import type { ZodError } from 'zod';
import { adaptCompany } from '@/lib/import/companyAdapter';
import type { OwnContent } from '@/lib/schema/own';
import { draftToTemplate } from './convert';
import { draftProblems } from './validate';
import { OWN_KIND, OWN_VERSION, type Draft, type OwnRecord, type Readiness } from './types';

export type BuildResult =
  | { ok: true; record: OwnRecord; generated: string[]; warnings: string[] }
  | { ok: false; errors: string[] };

/** Turns a Zod error on the built company into plain sentences naming the item. */
function friendly(e: ZodError, t: Record<string, unknown>): string[] {
  return e.issues.map((i) => {
    const [list, idx, field] = i.path;
    const items = typeof list === 'string' ? (t[list] as { name?: string; jobTitle?: string }[] | undefined) : undefined;
    const item = typeof idx === 'number' ? items?.[idx] : undefined;
    const label = { zones: 'Area', assets: 'Device or service', people: 'Person', suppliers: 'Supplier', dataAssets: 'Data', data: 'Data' }[String(list)] ?? 'Company';
    const name = item ? ` "${item.jobTitle ?? item.name ?? String(idx)}"` : '';
    return `${label}${name}${field ? ` (${String(field)})` : ''}: ${i.message}`;
  });
}

export function buildOwn(draft: Draft, readiness: Readiness, own: Pick<OwnContent, 'questions' | 'unsure'>, opts: { id?: string; takenIds?: string[]; now?: Date } = {}): BuildResult {
  const problems = draftProblems(draft);
  if (problems.length) return { ok: false, errors: problems.map((p) => p.message) };
  const template = draftToTemplate(draft, readiness, own);
  // Keep the id when editing (progress is saved against it); make new ids unique on this device.
  if (opts.id) template.id = opts.id;
  try {
    const { company, generated, warnings } = adaptCompany(template, 'your company', { own: true });
    let id = company.id;
    if (!opts.id) {
      const taken = new Set(opts.takenIds ?? []);
      for (let n = 2; taken.has(id); n++) id = `${company.id}-${n}`;
    }
    // The answers travel with the model so the report and Danzell pages can see what is still unanswered.
    const final = { ...company, id, meta: { ...company.meta, readinessAnswers: readiness } };
    const record: OwnRecord = { kind: OWN_KIND, version: OWN_VERSION, id, savedAt: (opts.now ?? new Date()).toISOString(), draft, readiness, company: final };
    return { ok: true, record, generated, warnings };
  } catch (e) {
    const err = e as ZodError | Error;
    if ('issues' in err && Array.isArray(err.issues)) return { ok: false, errors: friendly(err as ZodError, template) };
    return { ok: false, errors: [err.message] };
  }
}
