/** Node-only: reads one supplied company file, adapts it and applies its overrides (used by the import script and tests). */
import fs from 'node:fs';
import path from 'node:path';
import { CompanySchema } from '@/lib/schema/company';
import { adaptCompany, type AdapterResult } from './companyAdapter';
import { applyOverrides } from './overrides';

export type ImportResult = AdapterResult & { overrides: string[]; overrideFile: string | null };

export function importSource(sourceFile: string, root = process.cwd()): ImportResult {
  const rel = path.relative(root, sourceFile);
  const raw = JSON.parse(fs.readFileSync(sourceFile, 'utf8'));
  const adapted = adaptCompany(raw, rel);
  const overrideFile = path.join(root, 'content/overrides', `${adapted.company.id}.json`);
  if (!fs.existsSync(overrideFile)) return { ...adapted, overrides: [], overrideFile: null };
  const { result, applied } = applyOverrides(adapted.company, JSON.parse(fs.readFileSync(overrideFile, 'utf8')));
  const parsed = CompanySchema.safeParse(result);
  if (!parsed.success) throw new Error(`${path.relative(root, overrideFile)}: result is not a valid company: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
  return { ...adapted, company: parsed.data, overrides: applied, overrideFile: path.relative(root, overrideFile) };
}
