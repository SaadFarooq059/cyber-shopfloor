import { describe, expect, it } from 'vitest';
import { CompanySchema } from '@/lib/schema/company';
import { sampleCompany } from './fixtures';

const messages = (v: unknown) => {
  const r = CompanySchema.safeParse(v);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe('CompanySchema', () => {
  it('accepts the sample company', () => {
    expect(messages(sampleCompany())).toEqual([]);
  });

  it('rejects a company not marked fictional', () => {
    const c = sampleCompany();
    c.isFictional = false;
    expect(messages(c).join()).toMatch(/fictional/);
  });

  it('rejects an asset in an unknown zone', () => {
    const c = sampleCompany();
    c.assets[0].zoneId = 'z-nowhere';
    expect(messages(c)).toContain('unknown zone "z-nowhere"');
  });

  it('rejects a one-sided supplier link', () => {
    const c = sampleCompany();
    c.suppliers[0].assetIds.push('a-cad-ws');
    expect(messages(c).join()).toMatch(/does not list supplier/);
  });

  it('requires exactly one best fix option', () => {
    const c = sampleCompany();
    c.assets[0].findings[0].fixOptions[1].verdict = 'best';
    expect(messages(c).join()).toMatch(/exactly one "best"/);
  });

  it('rejects duplicate ids', () => {
    const c = sampleCompany();
    c.people.push({ ...c.people[0] });
    expect(messages(c).join()).toMatch(/duplicate person id/);
  });

  it('keeps extra fields in meta', () => {
    const c = sampleCompany();
    c.meta = { scenarioIdeas: [{ title: 'x' }] };
    const r = CompanySchema.parse(c);
    expect(r.meta).toEqual({ scenarioIdeas: [{ title: 'x' }] });
  });
});
