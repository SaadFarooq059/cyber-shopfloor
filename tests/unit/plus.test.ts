import { describe, expect, it } from 'vitest';
import { CompanySchema, type Company } from '@/lib/schema';
import { loadValidContent } from '@/lib/content/load';
import {
  assessmentSample,
  breaksPatchRule,
  checkResult,
  drawSample,
  evaluateRetest,
  failingUnits,
  itemsForTest,
  retestBudget,
  sampleSize,
  testResult,
  units,
  type PlusTestId,
  type RetestOption,
} from '@/lib/engine/plus';
import { generatePlus, unitsFromName, withPlus } from '@/lib/import/plusDefaults';
import { adaptCompany } from '@/lib/import/companyAdapter';
import { sampleCompany } from './fixtures';

const company = (): Company => CompanySchema.parse(sampleCompany());
const { plus: text, companies } = loadValidContent();
const options = text.retest.options as Record<PlusTestId, RetestOption[]>;
const allUnits = (c: Company) => units(c).map((u) => u.key);

describe('Plus results follow Module B', () => {
  it('uses the default state when Module B has not been played', () => {
    const c = company();
    const router = c.plus!.services.find((s) => s.assetId === 'a-office-router')!;
    expect(checkResult(c, router, {})).toBe('fail');
    const other = c.plus!.services.find((s) => s.id === 'svc-other')!;
    expect(checkResult(c, other, {})).toBe('pass');
  });
  it('passes a check whose finding was fixed (best or acceptable) and fails one left unfixed or ineffective', () => {
    const c = company();
    const router = c.plus!.services.find((s) => s.assetId === 'a-office-router')!;
    expect(checkResult(c, router, { 'a-office-router/f-router-remote': 'x1' })).toBe('pass');
    // Module B played, but this finding left alone → fail
    expect(checkResult(c, router, { 'a-finance-pc/f-fin-admin': 'x1' })).toBe('fail');
    // An acceptable fix counts as fixed (SPEC §17); an ineffective one doesn't.
    expect(checkResult(c, router, { 'a-office-router/f-router-remote': 'x2' })).toBe('pass');
    const unit = units(c).find((u) => u.assetId === 'a-sales-laptops')!.key;
    const malware = (fix: string) => itemsForTest(c, 'CEP-03', [unit], { 'a-sales-laptops/f-sales-av': fix })[0]!.result;
    const opts = c.assets.find((a) => a.id === 'a-sales-laptops')!.findings[0]!.fixOptions;
    expect(malware(opts.find((o) => o.verdict === 'best')!.id)).toBe('pass');
    expect(malware(opts.find((o) => o.verdict === 'acceptable')!.id)).toBe('pass');
    expect(itemsForTest(c, 'CEP-03', [unit], { 'a-finance-pc/f-fin-admin': 'x1' })[0]!.result).toBe('fail'); // B played, this one left open
  });
  it('MFA fails while partial MFA is in place and passes once MFA is on for everyone', () => {
    const c = company();
    const m365 = itemsForTest(c, 'CEP-04', [], {}).find((i) => i.assetId === 'a-m365')!;
    expect(m365.result).toBe('fail');
    expect(m365.evidence).toEqual({ kind: 'mfa', normal: false, admin: true });
    const fixed = itemsForTest(c, 'CEP-04', [], { 'a-m365/f-mfa': 'x1' }).find((i) => i.assetId === 'a-m365')!;
    expect(fixed.result).toBe('pass');
    expect(itemsForTest(c, 'CEP-04', [], { 'a-m365/f-mfa': 'x2' }).find((i) => i.assetId === 'a-m365')!.result).toBe('fail');
  });
});

describe('CEP-02 patching rule', () => {
  const u = (cvss: number, vendorRating: 'low' | 'medium' | 'high' | 'critical', daysAvailable: number, unsupported = false) => ({ id: 'u', title: 'u', cvss, vendorRating, daysAvailable, unsupported });
  it('fails high or critical updates available for more than 14 days', () => {
    expect(breaksPatchRule(u(7.0, 'medium', 15))).toBe(true);
    expect(breaksPatchRule(u(5.0, 'high', 30))).toBe(true);
    expect(breaksPatchRule(u(9.8, 'critical', 14))).toBe(false);
    expect(breaksPatchRule(u(6.9, 'medium', 90))).toBe(false);
  });
  it('always fails unsupported software', () => expect(breaksPatchRule(u(0, 'low', 0, true))).toBe(true));
  it('hides the failing update once the finding is fixed, leaving only updates that are within the rule', () => {
    const c = company();
    const shop = units(c).find((x) => x.assetId === 'a-shopfloor-pc')!.key;
    const before = itemsForTest(c, 'CEP-02', [shop], {})[0]!;
    expect(before.result).toBe('fail');
    expect(before.reason).toMatch(/more than 14/);
    const after = itemsForTest(c, 'CEP-02', [shop], { 'a-shopfloor-pc/f-sf-patch': 'x1' })[0]!;
    expect(after.result).toBe('pass');
    expect(after.evidence.kind === 'patch' && after.evidence.updates.length).toBeGreaterThan(0);
  });
});

describe('sampling', () => {
  it('splits "(x3)" assets into units and samples different units', () => {
    expect(unitsFromName('Finance PCs (x3)')).toBe(3);
    expect(unitsFromName('Label PC')).toBe(1);
    const c = company();
    expect(units(c).filter((x) => x.assetId === 'a-finance-pc')).toHaveLength(3);
    const s = drawSample(units(c), 42, 5);
    expect(new Set(s).size).toBe(5);
    expect(drawSample(units(c), 42, 5)).toEqual(s); // same seed, same sample
    const again = drawSample(units(c), 7, 5, s);
    expect(again.some((k) => s.includes(k))).toBe(false); // never repeats excluded units
  });
  it('the assessment sample always contains a weak device when one exists', () => {
    const c = company();
    const weak = failingUnits(c, {});
    for (const seed of [1, 2, 3, 99, 12345]) {
      const s = assessmentSample(c, seed, {});
      expect(s).toHaveLength(sampleSize(c));
      expect(s.some((k) => weak.includes(k))).toBe(true);
    }
  });
});

describe('C3 retest (2026 rules)', () => {
  const setup = () => {
    const c = company();
    const seed = 2024;
    const sample = assessmentSample(c, seed, {});
    const failed = (['CEP-01', 'CEP-02', 'CEP-03', 'CEP-04', 'CEP-05'] as PlusTestId[]).filter((t) => testResult(itemsForTest(c, t, sample, {})) === 'fail');
    return { c, seed, sample, failed };
  };
  it('passes when every failed test gets the fix that covers every device', () => {
    const { c, seed, sample, failed } = setup();
    const choices = Object.fromEntries(failed.map((t) => [t, options[t].find((o) => o.verdict === 'best')!.id]));
    const r = evaluateRetest(c, {}, seed, sample, failed, choices, options);
    expect(r.awarded).toBe(true);
    expect(r.newSample.some((k) => sample.includes(k))).toBe(false); // new devices, not the same ones
  });
  it('fails a sample-only fix when other affected devices exist, because the new sample finds them', () => {
    const c = company();
    // Sales laptops: malware off on a 12-unit group. Sample one unit, fix only that one.
    const unit = units(c).find((u) => u.assetId === 'a-sales-laptops')!.key;
    const sampleOnly = options['CEP-03'].find((o) => o.verdict === 'sampleOnly')!;
    const r = evaluateRetest(c, {}, 5, [unit], ['CEP-03'], { 'CEP-03': sampleOnly.id }, options);
    expect(r.awarded).toBe(false);
    expect(r.outcomes[0]!.stillFailing.length).toBeGreaterThan(0);
  });
  it('fails ineffective fixes and missing choices; the budget covers the best fixes exactly', () => {
    const { c, seed, sample, failed } = setup();
    expect(failed.length).toBeGreaterThan(0);
    const r = evaluateRetest(c, {}, seed, sample, failed, {}, options);
    expect(r.awarded).toBe(false);
    expect(retestBudget(failed, options)).toBe(failed.reduce((n, t) => n + options[t].find((o) => o.verdict === 'best')!.cost, 0));
  });
});

describe('Plus defaults for any company model', () => {
  it('both shipped company models have a Plus block covering all five tests', () => {
    for (const c of companies) {
      expect(c.plus, c.id).toBeDefined();
      expect(c.plus!.services.length).toBeGreaterThan(0);
      expect(c.plus!.devices.length).toBeGreaterThan(0);
      expect(allUnits(c).length).toBeGreaterThanOrEqual(sampleSize(c));
    }
  });
  it('links checks to the findings that cause them to fail', () => {
    const c = company();
    const { plus, generated } = generatePlus({ ...c, plus: undefined });
    expect(plus.devices.find((d) => d.assetId === 'a-finance-pc')!.separation.finding).toBe('a-finance-pc/f-fin-admin');
    expect(plus.devices.find((d) => d.assetId === 'a-cad-ws')!.patching.updates.some((u) => u.unsupported)).toBe(true);
    expect(plus.cloud.find((x) => x.assetId === 'a-m365')!.finding).toBe('a-m365/f-mfa');
    expect(generated.length).toBeGreaterThan(5);
    expect(() => CompanySchema.parse({ ...c, plus })).not.toThrow();
  });
  it('the adapter generates Plus data for a minimal supplied company and lists it', () => {
    const raw = {
      name: 'Testford Widgets Ltd',
      zones: [{ name: 'Office' }, { name: 'Cloud services' }],
      assets: [
        { name: 'Office PCs (x4)', zoneId: 'z-1', category: 'IT', internetConnected: true, knownWeaknesses: ['Security updates paused for months'] },
        { name: 'Email', zoneId: 'z-2', category: 'Cloud', internetConnected: true, knownWeaknesses: ['MFA only for directors'] },
      ],
    };
    const { company: c, generated } = adaptCompany(raw, 'test');
    expect(c.plus!.devices[0]!.units).toBe(4);
    expect(c.plus!.devices[0]!.patching.finding).toBeDefined();
    expect(c.plus!.cloud[0]!.finding).toBeDefined();
    expect(generated.some((g) => g.startsWith('Plus'))).toBe(true);
  });
  it('keeps a company’s own Plus block', () => {
    const c = company();
    expect(withPlus(c).generated).toEqual([]);
  });
  it('rejects Plus data that points at unknown findings', () => {
    const raw = sampleCompany();
    raw.plus.services[0].finding = 'a-office-router/nope';
    expect(CompanySchema.safeParse(raw).success).toBe(false);
  });
});
