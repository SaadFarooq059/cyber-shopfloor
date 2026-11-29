import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadContent } from '@/lib/content/load';
import { CompanySchema } from '@/lib/schema/company';

describe('content', () => {
  const report = loadContent();

  it('has no validation errors', () => {
    expect(report.errors).toEqual([]);
  });

  it('every file in content/companies passes the Company schema', () => {
    const dir = path.join(process.cwd(), 'content/companies');
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const r = CompanySchema.safeParse(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
      expect(r.success, `${f}: ${r.success ? '' : r.error.message}`).toBe(true);
    }
  });

  it('includes every learning aid id from SPEC §3 and §17', () => {
    const ids = report.learningAidRefs.map((r) => r.id).sort();
    expect(ids).toEqual(
      ['AW-01', 'AW-02', 'AW-03', 'AW-04a', 'AW-04b', 'AW-04c', 'AW-05', 'AW-06',
       'CE-01', 'CE-02', 'CE-03-FW', 'CE-03-MP', 'CE-03-SC', 'CE-03-SU', 'CE-03-UA', 'CE-04', 'CE-05', 'CE-06',
       'CEP-01', 'CEP-02', 'CEP-03', 'CEP-04', 'CEP-05', 'CEP-06', 'CEP-07'].sort(),
    );
  });

  it('keeps the supplied sample unchanged in content/source; the model differs only by generated Plus data and the listed overrides', async () => {
    const { execSync } = await import('node:child_process');
    // The supplied file is byte-for-byte what was committed at M0.
    const firstCommit = execSync('git rev-list --max-parents=0 HEAD', { encoding: 'utf8' }).trim();
    const original = execSync(`git show ${firstCommit}:content/source/company.sample.json`, { encoding: 'utf8' });
    const src = fs.readFileSync(path.join(process.cwd(), 'content/source/company.sample.json'), 'utf8');
    expect(src).toBe(original);
    // Adapting the source (which adds generated Plus data) and re-applying the overrides gives exactly the shipped model.
    const { applyOverrides } = await import('@/lib/import/overrides');
    const { adaptCompany } = await import('@/lib/import/companyAdapter');
    const overrides = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/overrides/yorvale.json'), 'utf8'));
    const model = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/companies/yorvale.json'), 'utf8'));
    expect(model).toEqual(applyOverrides(adaptCompany(JSON.parse(src)).company, overrides).result);
  });

  it('reports invalid JSON as an error instead of throwing', () => {
    const tmp = fs.mkdtempSync(path.join(process.cwd(), 'tests/.tmp-'));
    try {
      fs.mkdirSync(path.join(tmp, 'companies'));
      fs.writeFileSync(path.join(tmp, 'companies/broken.json'), '{ not json');
      const r = loadContent(tmp);
      expect(r.errors.some((e) => e.message.startsWith('cannot read JSON'))).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
