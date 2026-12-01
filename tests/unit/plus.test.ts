import { describe, expect, it } from 'vitest';
import { CompanySchema, type Company } from '@/lib/schema';
import { loadValidContent } from '@/lib/content/load';
import {
  affectedUnits,
  assessmentSample,
  breaksPatchRule,
  checkResult,
  drawSample,
  evaluateRetest,
  failingUnits,
  groupSampleSize,
  groups,
  hiddenWeaknesses,
  itemsForTest,
  parseSampleCode,
  PLUS_TESTS,
  retestBudget,
  sampleCode,
  sampleSize,
  SEED_LIMIT,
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
    const m365 = itemsForTest(c, 'CEP-04', allUnits(c), {}).find((i) => i.assetId === 'a-m365')!;
    expect(m365.result).toBe('fail');
    expect(m365.evidence).toEqual({ kind: 'mfa', normal: false, admin: true });
    const fixed = itemsForTest(c, 'CEP-04', allUnits(c), { 'a-m365/f-mfa': 'x1' }).find((i) => i.assetId === 'a-m365')!;
    expect(fixed.result).toBe('pass');
    expect(itemsForTest(c, 'CEP-04', allUnits(c), { 'a-m365/f-mfa': 'x2' }).find((i) => i.assetId === 'a-m365')!.result).toBe('fail');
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

describe('sampling (groups by type and operating system, seeded)', () => {
  const table = text.sampling.table;
  it('splits "(x3)" assets into units, and groups devices by type and OS with cloud services as their own group', () => {
    expect(unitsFromName('Finance PCs (x3)')).toBe(3);
    expect(unitsFromName('Label PC')).toBe(1);
    const c = company();
    expect(units(c).filter((x) => x.assetId === 'a-finance-pc')).toHaveLength(3);
    const labels = groups(c, table).map((g) => g.label);
    expect(labels).toEqual(expect.arrayContaining(['Windows 11 desktops', 'Windows 11 laptops', 'Android tablets', 'Cloud services']));
    for (const g of groups(c, table)) expect(g.size).toBe(groupSampleSize(g.units.length, table));
    expect(groupSampleSize(1, table)).toBe(1);
    expect(groupSampleSize(3, table)).toBe(2);
    expect(groupSampleSize(8, table)).toBe(3);
    expect(groupSampleSize(40, table)).toBe(4);
    expect(groupSampleSize(200, table)).toBe(5);
  });
  it('the same seed gives the same sample; different seeds give different ones', () => {
    for (const c of companies) {
      const a = assessmentSample(c, 4242, table);
      expect(assessmentSample(c, 4242, table)).toEqual(a);
      const others = [1, 2, 3, 4, 5].map((s) => assessmentSample(c, s, table).join());
      expect(new Set(others).size).toBeGreaterThan(1);
    }
  });
  it('samples only in-scope devices and cloud services, picks the right number from every group, and says why', () => {
    for (const c of companies) {
      const entries = drawSample(c, 99, table);
      const byKey = new Map(units(c).map((u) => [u.key, u]));
      expect(entries).toHaveLength(sampleSize(c, table));
      expect(new Set(entries.map((e) => e.key)).size).toBe(entries.length);
      for (const e of entries) {
        const u = byKey.get(e.key)!;
        const asset = c.assets.find((a) => a.id === u.assetId)!;
        expect(asset.scopeHint).toBe('likelyInScope');
        expect(['IT', 'Mobile', 'Cloud']).toContain(asset.category);
        expect(e.reason).toMatch(e.groupCount === 1 ? /only one of its kind/ : new RegExp(`1 of ${e.groupCount} ${e.group}`));
      }
      for (const g of groups(c, table)) expect(entries.filter((e) => e.group === g.label)).toHaveLength(g.size);
    }
  });
  it('sample codes round-trip, forgiving case and look-alike letters', () => {
    for (const seed of [0, 1, 31, 32, 123456, SEED_LIMIT - 1]) {
      const code = sampleCode(seed);
      expect(code).toMatch(/^[0-9A-Z]{6}$/);
      expect(parseSampleCode(code)).toBe(seed);
      expect(parseSampleCode(code.toLowerCase())).toBe(seed);
    }
    expect(parseSampleCode('O0O0O1')).toBe(parseSampleCode('000001'));
    expect(parseSampleCode('hello!')).toBeNull();
    expect(parseSampleCode('ABC')).toBeNull();
  });
  it('results follow device state: only affected units fail, and weaknesses outside the sample stay hidden', () => {
    const c = company();
    const laptops = c.plus!.devices.find((d) => d.assetId === 'a-sales-laptops')!;
    const hit = affectedUnits(c, laptops, 'malware', {});
    expect(hit.size).toBe(Math.ceil(laptops.units / 2)); // malware off on about half the laptops
    const all = units(c).filter((u) => u.deviceId === laptops.id);
    const bad = all.find((u) => hit.has(u.n))!;
    const good = all.find((u) => !hit.has(u.n))!;
    expect(testResult(itemsForTest(c, 'CEP-03', [bad.key], {}))).toBe('fail');
    expect(testResult(itemsForTest(c, 'CEP-03', [good.key], {}))).toBe('pass');
    // A sample with only the good unit: the bad one is a hidden weakness.
    const hidden = hiddenWeaknesses(c, {}, [good.key]);
    expect(hidden.map((h) => h.key)).toContain(bad.key);
    expect(hidden.find((h) => h.key === good.key)).toBeUndefined();
    // Fixing it in Module B (best fix) clears it everywhere.
    const f = laptops.malware.finding!;
    const [aid, fid] = f.split('/');
    const best = c.assets.find((a) => a.id === aid)!.findings.find((x) => x.id === fid)!.fixOptions.find((o) => o.verdict === 'best')!;
    expect(testResult(itemsForTest(c, 'CEP-03', [bad.key], { [f]: best.id }))).toBe('pass');
  });
  it('a tiny company with one device per group samples everything', () => {
    const raw = sampleCompany();
    raw.plus.devices = raw.plus.devices.slice(0, 2).map((d: { units: number }, i: number) => ({ ...d, units: 1, kind: i ? 'laptop' : 'desktop' }));
    raw.plus.cloud = raw.plus.cloud.slice(0, 1);
    const c = CompanySchema.parse(raw);
    expect(assessmentSample(c, 7, table).sort()).toEqual(allUnits(c).sort());
    const failed = PLUS_TESTS.filter((t) => testResult(itemsForTest(c, t, assessmentSample(c, 7, table), {})) === 'fail');
    const r = evaluateRetest(c, {}, 7, failed, {}, options, table);
    expect(r.newSample.length).toBeGreaterThan(0); // no spare devices: the same ones are sampled again
    expect(hiddenWeaknesses(c, {}, assessmentSample(c, 7, table))).toEqual([]);
  });
});

describe('C3 retest (2026 rules)', () => {
  const table = text.sampling.table;
  const failedFor = (c: Company, seed: number) => PLUS_TESTS.filter((t) => testResult(itemsForTest(c, t, assessmentSample(c, seed, table), {})) === 'fail');
  it('checks the original failures plus a new sample of different devices from the same groups', () => {
    const c = company();
    const seed = 2024;
    const sample = assessmentSample(c, seed, table);
    const failed = failedFor(c, seed);
    const r = evaluateRetest(c, {}, seed, failed, {}, options, table);
    const failedUnits = failingUnits(c, {}, failed.filter((t) => t !== 'CEP-01')).filter((k) => sample.includes(k));
    expect(r.originalFailures.sort()).toEqual(failedUnits.sort());
    for (const k of failedUnits) expect(r.checked).toContain(k);
    // New devices: none of the new sample was in the first sample where the group had spares.
    for (const e of r.newSample) {
      const g = groups(c, table).find((x) => x.label === e.group)!;
      if (g.units.length >= 2 * g.size) expect(sample).not.toContain(e.key);
    }
    const again = evaluateRetest(c, {}, seed, failed, {}, options, table); // same code, same retest
    expect(again.newSample).toEqual(r.newSample);
    expect(again.checked).toEqual(r.checked);
    expect(again.outcomes.map((o) => [o.test, o.result, o.stillFailing])).toEqual(r.outcomes.map((o) => [o.test, o.result, o.stillFailing]));
  });
  it('passes when every failed test gets the fix that covers every device', () => {
    const c = company();
    const failed = failedFor(c, 2024);
    const choices = Object.fromEntries(failed.map((t) => [t, options[t].find((o) => o.verdict === 'best')!.id]));
    const r = evaluateRetest(c, {}, 2024, failed, choices, options, table);
    expect(r.awarded).toBe(true);
    expect(r.certificateLost).toBe(false);
  });
  it('a sample-only fix fails when the new sample lands on an unfixed device, and passes by luck (still a risk) when it misses', () => {
    const c = company();
    const sampleOnly = (t: PlusTestId) => options[t].find((o) => o.verdict === 'sampleOnly');
    let caught = false;
    let lucky = false;
    for (let seed = 1; seed < 300 && !(caught && lucky); seed++) {
      const failed = failedFor(c, seed).filter((t) => t === 'CEP-03');
      if (!failed.length) continue;
      const r = evaluateRetest(c, {}, seed, failed, { 'CEP-03': sampleOnly('CEP-03')!.id }, options, table);
      const o = r.outcomes[0]!;
      if (o.result === 'fail') {
        caught = true;
        expect(o.stillFailing.length).toBeGreaterThan(0);
        expect(o.explanation).toMatch(/didn't fix/);
      } else if (o.missed.length) {
        lucky = true;
        expect(o.explanation).toMatch(/still a risk/);
      }
    }
    expect(caught).toBe(true);
    expect(lucky).toBe(true);
  });
  it('a second failure loses the Cyber Essentials certificate too; the budget covers the best fixes exactly', () => {
    const c = company();
    const failed = failedFor(c, 2024);
    expect(failed.length).toBeGreaterThan(0);
    const r = evaluateRetest(c, {}, 2024, failed, {}, options, table);
    expect(r.awarded).toBe(false);
    expect(r.certificateLost).toBe(true);
    expect(text.retest.certificateLost).toBe('Cyber Essentials certificate also lost');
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
