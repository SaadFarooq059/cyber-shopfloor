import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { adaptCompany, findingFromWeakness } from '@/lib/import/companyAdapter';
import { importSource } from '@/lib/import/importSource';
import { applyOverrides } from '@/lib/import/overrides';
import { CompanySchema } from '@/lib/schema';
import { loadValidContent } from '@/lib/content/load';
import { missingForScenario } from '@/lib/engine/tokens';
import { buildLayout } from '@/lib/factory/layout';
import { sampleCompany } from './fixtures';

const template = () => JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/templates/company.template.json'), 'utf8'));

describe('company adapter (SPEC §6.3)', () => {
  it('passes an internal-format company straight through, generating nothing', () => {
    const r = adaptCompany(sampleCompany());
    expect(r.generated).toEqual([]);
    expect(r.company).toEqual(CompanySchema.parse(sampleCompany()));
  });

  it('maps the template shape (owner, suppliers, knownWeaknesses, data/storedOn) and keeps extras in meta', () => {
    const raw = template();
    raw.zones[0].type = 'office';
    raw.assets[0].category = 'IT';
    raw.people[0].role = 'manager';
    raw.suppliers[0].kind = 'itProvider';
    raw.suppliers[0].access = 'remoteSupport';
    raw.data[0].type = 'design';
    raw.assets[0].knownWeaknesses = ['MFA not on'];
    const { company, generated } = adaptCompany(raw, 'template');
    expect(company.assets[0]).toMatchObject({ ownerPersonId: 'p-dev', supplierIds: ['s-msp'] });
    expect(company.suppliers[0]!.assetIds).toEqual(['a-finance-pc']); // reconciled from the asset side
    expect(company.dataAssets[0]!.storedOnAssetIds).toEqual(['a-finance-pc']);
    expect(company.assets[0]!.findings[0]).toMatchObject({ control: 'userAccessControl', title: 'MFA not on' });
    expect(company.meta?.scenarioIdeas).toBeDefined();
    expect((company.meta?.itemExtras as Record<string, Record<string, unknown>>).assets!['a-finance-pc']).toMatchObject({ knownWeaknesses: ['MFA not on'] });
    expect(generated.some((g) => g.includes('isFictional'))).toBe(true);
  });

  it('tolerates missing optional fields and infers types, listing every generated item', () => {
    const { company, generated } = adaptCompany({
      name: 'Testbridge Widgets',
      zones: [{ id: 'z1', name: 'Packing Warehouse' }],
      assets: [{ id: 'a1', zoneId: 'z1', name: 'Packing PLC', category: 'OT' }],
      people: [{ id: 'p1', name: 'Alex' }],
      suppliers: [{ id: 's1', name: 'Speedy Couriers', service: 'Parcel delivery' }],
    });
    expect(company.zones[0]!.type).toBe('stores');
    expect(company.assets[0]).toMatchObject({ internetConnected: false, scopeHint: 'seekAdvice', findings: [] });
    expect(company.people[0]).toMatchObject({ role: 'allStaff', zoneId: 'z1' });
    expect(company.suppliers[0]).toMatchObject({ kind: 'logistics', access: 'none' });
    expect(generated.length).toBeGreaterThan(5);
  });

  it('maps weaknesses to the right control', () => {
    const control = (t: string) => findingFromWeakness(t, 0).control;
    expect(control('Default admin password still set')).toBe('secureConfiguration');
    expect(control('Unsupported operating system')).toBe('securityUpdates');
    expect(control('Remote access always on')).toBe('firewalls');
    expect(control('Anti-virus turned off')).toBe('malwareProtection');
    expect(control("Leaver's account still active")).toBe('userAccessControl');
    expect(findingFromWeakness('x', 0).fixOptions.filter((o) => o.verdict === 'best')).toHaveLength(1);
  });

  it('rejects input it cannot use', () => {
    expect(() => adaptCompany([], 'x')).toThrow(/object/);
    expect(() => adaptCompany({ zones: [] }, 'x')).toThrow(/name/);
    expect(() => adaptCompany({ name: 'No Zones Ltd', zones: [] }, 'x')).toThrow(/zone/);
  });

  it('content/companies is up to date with content/source (run npm run import:companies)', () => {
    for (const f of fs.readdirSync(path.join(process.cwd(), 'content/source')).filter((x) => x.endsWith('.json'))) {
      const { company } = importSource(path.join(process.cwd(), 'content/source', f));
      const out = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/companies', `${company.id}.json`), 'utf8'));
      expect(out, f).toEqual(JSON.parse(JSON.stringify(company)));
    }
  });
});

describe('two company models, no code changes (SPEC §13 M6, acceptance 7)', () => {
  const content = loadValidContent();
  it('loads at least two company models', () => {
    expect(content.companies.map((c) => c.id).sort()).toEqual(expect.arrayContaining(['kestrelby', 'yorvale']));
  });
  it('every company can play every Awareness scenario and has Module B findings and a layout', () => {
    for (const c of content.companies) {
      for (const s of content.scenarios) expect(missingForScenario(s, c), `${c.id} ${s.id}`).toEqual([]);
      expect(c.assets.some((a) => a.findings.length), c.id).toBe(true);
      const layout = buildLayout(c);
      expect(layout.assets).toHaveLength(c.assets.length);
    }
  });
});

describe('overrides', () => {
  it('patches items by id and reports each change', () => {
    const { result, applied } = applyOverrides({ items: [{ id: 'a', v: 1 }, { id: 'b', v: 2 }] }, { items: { b: { v: 3 } } });
    expect(result).toEqual({ items: [{ id: 'a', v: 1 }, { id: 'b', v: 3 }] });
    expect(applied).toEqual(['company.items[b].v: 2 → 3']);
  });
  it('refuses an id that does not exist', () => {
    expect(() => applyOverrides({ items: [{ id: 'a' }] }, { items: { zzz: { v: 1 } } })).toThrow(/no item with id "zzz"/);
  });
});
