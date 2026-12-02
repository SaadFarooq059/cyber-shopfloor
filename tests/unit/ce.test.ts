/**
 * "Which Cyber Essentials controls apply?" (content/ce-applicability.json, lib/ce): every asset in both bundled
 * companies and a stress company (dummy data) gets an answer for all five controls; adjustments and per-asset
 * overrides work; machines and sensors (OT, IoT) never get a definitive answer; statuses come from Module B,
 * "Your own company" answers and the readiness sheet, and a gap links to the right place.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadValidContent } from '@/lib/content/load';
import { CompanySchema, type Company } from '@/lib/schema/company';
import { CeApplicabilitySchema } from '@/lib/schema/ce';
import { CE_LEVELS, CONTROL_KEYS } from '@/lib/schema/keys';
import { controlsFor, nounFor } from '@/lib/ce/applicability';
import { b2Href, b5Href, ceBadges, ceView, controlStatus, type ReadinessQuestionRef } from '@/lib/ce/status';
import { emptyCompanyProgress } from '@/lib/engine/shapes';
import { findingKey } from '@/lib/engine/essentials';
import { sampleCompany } from './fixtures';

const content = loadValidContent();
const rules = content.ce;
const questions: ReadinessQuestionRef[] = content.own.questions.map((q) => ({ id: q.id, control: q.control, appliesTo: [...q.appliesTo], short: q.short }));
const rawRules = () => JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/ce-applicability.json'), 'utf8'));

/** Every category, with and without internet, supplier remote access, each cloud type, odd names and scope hints. Dummy data. */
function stressCompany(): Company {
  const base = sampleCompany();
  const zone = base.zones[0].id;
  const cats = ['IT', 'OT', 'Cloud', 'Network', 'Mobile', 'IoT'] as const;
  const assets: Record<string, unknown>[] = [];
  let n = 0;
  for (const category of cats)
    for (const internetConnected of [true, false])
      for (const hint of ['likelyInScope', 'likelyOutOfScope', 'seekAdvice'] as const) {
        n++;
        assets.push({
          id: `x${n}`,
          zoneId: zone,
          name: n % 4 === 0 ? `Thing with an unusual name and no obvious type ${n} (x${n})` : `${category} device ${n}`,
          category,
          description: 'Dummy.',
          internetConnected,
          scopeHint: hint,
          scopeRationale: 'Dummy.',
          findings: [],
          ...(category === 'Cloud' ? { ce: { serviceType: (['SaaS', 'PaaS', 'IaaS'] as const)[n % 3] } } : {}),
        });
      }
  const remoteIds = assets.filter((_, i) => i % 2 === 0).map((a) => a.id as string);
  const supplier = { id: 'sx', kind: 'itProvider', name: 'Remote Help Ltd (fictional)', service: 'Dummy', access: 'remoteSupport', assetIds: remoteIds };
  const withSup = assets.map((a) => (remoteIds.includes(a.id as string) ? { ...a, supplierIds: ['sx'] } : a));
  return CompanySchema.parse({ ...base, id: 'stress', assets: withSup, suppliers: [supplier], dataAssets: [], plus: undefined });
}

const companies = [...content.companies, stressCompany()];

describe('which Cyber Essentials controls apply', () => {
  for (const company of companies)
    it(`${company.id}: every asset gets all five controls, filled-in wording and a status`, () => {
      const view = ceView(company, rules, emptyCompanyProgress(), questions);
      expect(view.size).toBe(company.assets.length);
      for (const a of company.assets) {
        const v = view.get(a.id)!;
        expect(v.controls.map((c) => c.control)).toEqual([...CONTROL_KEYS]);
        v.controls.forEach((c, i) => {
          expect(CE_LEVELS).toContain(c.level);
          expect(c.why, `${a.id} ${c.control}`).not.toMatch(/[{}]/);
          expect(c.why.length).toBeGreaterThan(20);
          expect(c.checks.length).toBeGreaterThanOrEqual(1);
          expect(c.checks.length).toBeLessThanOrEqual(3);
          for (const k of c.checks) expect(k).not.toMatch(/[{}]/);
          expect(c.resources.length).toBeGreaterThan(0);
          // A status for everything that applies in some way; none for "not applicable".
          if (c.level === 'notApplicable') expect(v.statuses[i]).toBeNull();
          else expect(['met', 'gap', 'notChecked']).toContain(v.statuses[i]!.kind);
        });
        const badges = ceBadges(v);
        expect(badges.length).toBe(v.outOfScope ? 1 : 5);
        for (const b of badges) expect(b.mark).not.toBe('');
      }
    });

  it('machines and sensors (OT, IoT) never get a definitive answer, even with an override or an adjustment', () => {
    const company = stressCompany();
    const raw = JSON.parse(JSON.stringify(company));
    for (const a of raw.assets) if (a.category === 'OT' || a.category === 'IoT') a.ce = { controls: { firewalls: { level: 'applies' }, malwareProtection: { level: 'notApplicable', why: 'Overridden.' } } };
    const overridden = CompanySchema.parse(raw);
    for (const c of [company, overridden, ...content.companies])
      for (const a of c.assets.filter((x) => x.category === 'OT' || x.category === 'IoT'))
        for (const ctl of controlsFor(c, a, rules).controls) expect(ctl.level, `${c.id} ${a.id} ${ctl.control}`).toBe('check');
    // The override's wording still applies.
    const a = overridden.assets.find((x) => x.category === 'OT')!;
    expect(controlsFor(overridden, a, rules).controls.find((x) => x.control === 'malwareProtection')!.why).toBe('Overridden.');
  });

  it('the rules file cannot give OT or IoT a definitive level, and only known tokens are allowed', () => {
    const bad = rawRules();
    bad.categories.OT.controls.securityUpdates.level = 'applies';
    expect(CeApplicabilitySchema.safeParse(bad).success).toBe(false);
    const adj = rawRules();
    adj.adjustments.push({ id: 'all', when: {}, controls: { firewalls: { level: 'applies' } } });
    expect(CeApplicabilitySchema.safeParse(adj).success).toBe(false);
    const tok = rawRules();
    tok.categories.IT.controls.firewalls.why = 'Hello {company}.';
    expect(CeApplicabilitySchema.safeParse(tok).success).toBe(false);
    expect(CeApplicabilitySchema.safeParse(rawRules()).success).toBe(true);
  });

  it('a per-asset override replaces the level, the reason and the checks', () => {
    const raw = sampleCompany();
    const pc = raw.assets.find((a: { id: string }) => a.id === 'a-shopfloor-pc');
    pc.ce = { controls: { malwareProtection: { level: 'partly', why: 'Locked down to one approved app.', checks: ['Only the work order app can run'] } } };
    const company = CompanySchema.parse(raw);
    const mp = controlsFor(company, company.assets.find((a) => a.id === 'a-shopfloor-pc')!, rules).controls.find((c) => c.control === 'malwareProtection')!;
    expect(mp).toMatchObject({ level: 'partly', why: 'Locked down to one approved app.', checks: ['Only the work order app can run'], source: 'override' });
    // An invalid override is rejected by the schema.
    pc.ce = { controls: { malwareProtection: { level: 'sometimes' } } };
    expect(CompanySchema.safeParse(raw).success).toBe(false);
  });

  it('IT: all five apply, in plain words about this device (the shop-floor PC)', () => {
    const y = content.companies.find((c) => c.id === 'yorvale')!;
    const v = controlsFor(y, y.assets.find((a) => a.id === 'a-shopfloor-pc')!, rules);
    expect(v.controls.every((c) => c.level === 'applies')).toBe(true);
    expect(v.controls.find((c) => c.control === 'securityUpdates')!.why).toBe('This PC connects to the internet, so high-risk and critical updates must be installed within 14 days, and its software must still be supported.');
    expect(nounFor({ name: 'Sales & hire laptops (x12)', category: 'IT' }, rules)).toEqual({ noun: 'laptop', many: true });
    const laptops = controlsFor(y, y.assets.find((a) => a.id === 'a-sales-laptops')!, rules);
    expect(laptops.controls[0]!.why.startsWith('Each laptop ')).toBe(true);
  });

  it('network kit: firewalls and settings apply, malware protection usually not; a remote supplier is named', () => {
    const y = content.companies.find((c) => c.id === 'yorvale')!;
    const v = controlsFor(y, y.assets.find((a) => a.id === 'a-remote-tool')!, rules);
    const by = Object.fromEntries(v.controls.map((c) => [c.control, c]));
    expect(by.firewalls!.level).toBe('applies');
    expect(by.secureConfiguration!.level).toBe('applies');
    expect(by.malwareProtection!.level).toBe('notApplicable');
    const supplier = y.suppliers.find((s) => s.assetIds.includes('a-remote-tool') && s.access === 'remoteSupport')!;
    expect(by.firewalls!.why).toContain(supplier.name);
    expect(by.firewalls!.checks[0]).toMatch(/only when needed/);
  });

  it('cloud: accounts apply strongly (MFA is an automatic fail); the rest depends on the service type', () => {
    const y = content.companies.find((c) => c.id === 'yorvale')!;
    const saas = controlsFor(y, y.assets.find((a) => a.id === 'a-erp')!, rules);
    expect(saas.serviceType).toBe('SaaS');
    expect(saas.who).toMatch(/provider/i);
    const lv = (v: typeof saas, k: string) => v.controls.find((c) => c.control === k)!.level;
    expect(lv(saas, 'userAccessControl')).toBe('applies');
    expect(saas.controls.find((c) => c.control === 'userAccessControl')!.why).toMatch(/automatic fail/);
    expect(lv(saas, 'secureConfiguration')).toBe('applies');
    expect(lv(saas, 'firewalls')).toBe('partly');
    const paas = controlsFor(y, y.assets.find((a) => a.id === 'a-hire-portal')!, rules);
    expect(lv(paas, 'securityUpdates')).toBe('applies');
    // No type given: shared, ask the provider. IaaS: like your own computers.
    const raw = sampleCompany();
    const erp = raw.assets.find((a: { id: string }) => a.id === 'a-erp');
    delete erp.ce;
    const untyped = CompanySchema.parse(raw);
    expect(lv(controlsFor(untyped, untyped.assets.find((a) => a.id === 'a-erp')!, rules), 'firewalls')).toBe('partly');
    erp.ce = { serviceType: 'IaaS' };
    const iaas = CompanySchema.parse(raw);
    expect(lv(controlsFor(iaas, iaas.assets.find((a) => a.id === 'a-erp')!, rules), 'malwareProtection')).toBe('applies');
  });

  it('out of scope: from the learner\'s decision or the hint, with a reminder; machines get the advice note', () => {
    const y = content.companies.find((c) => c.id === 'yorvale')!;
    const pc = y.assets.find((a) => a.id === 'a-shopfloor-pc')!;
    expect(controlsFor(y, pc, rules, { scope: 'out' }).outOfScope).toEqual({ by: 'decision', machine: false });
    expect(controlsFor(y, pc, rules, { scope: 'in' }).outOfScope).toBeNull();
    const saw = y.assets.find((a) => a.id === 'a-cnc-saw')!;
    expect(controlsFor(y, saw, rules, { scope: 'out' }).outOfScope).toEqual({ by: 'decision', machine: true });
    const s = stressCompany();
    const hinted = s.assets.find((a) => a.scopeHint === 'likelyOutOfScope')!;
    expect(controlsFor(s, hinted, rules).outOfScope?.by).toBe('hint');
    expect(ceBadges({ ...controlsFor(s, hinted, rules), statuses: [] })[0]!.text).toBe('Out of scope');
  });
});

describe('cloud shared responsibility (NCSC Requirements for IT Infrastructure v3.3, Table 1)', () => {
  const TABLE: Record<'IaaS' | 'PaaS' | 'SaaS', Record<string, string>> = {
    IaaS: { firewalls: 'both', secureConfiguration: 'both', securityUpdates: 'both', userAccessControl: 'applicant', malwareProtection: 'both' },
    PaaS: { firewalls: 'providerSometimes', secureConfiguration: 'both', securityUpdates: 'both', userAccessControl: 'applicant', malwareProtection: 'providerSometimes' },
    SaaS: { firewalls: 'provider', secureConfiguration: 'both', securityUpdates: 'provider', userAccessControl: 'applicant', malwareProtection: 'provider' },
  };
  for (const type of ['IaaS', 'PaaS', 'SaaS'] as const)
    it(`${type}: who does each control, and the contract reminder on every cloud asset`, () => {
      const raw = sampleCompany();
      raw.assets.find((a: { id: string }) => a.id === 'a-erp').ce = { serviceType: type };
      const c = CompanySchema.parse(raw);
      const v = controlsFor(c, c.assets.find((a) => a.id === 'a-erp')!, rules);
      expect(v.cloudNote).toBe("Your organisation is always responsible for making sure each control is in place. Where the provider does it, make sure that's committed to in your contract.");
      for (const ctl of v.controls) {
        const who = TABLE[type][ctl.control]!;
        expect(ctl.who, `${type} ${ctl.control}`).toBe(rules.responsibility[who as keyof typeof rules.responsibility]);
        // Hands-on work for you (applicant or both) → Applies; mainly the provider → Partly applies. Never "not applicable".
        expect(ctl.level, `${type} ${ctl.control}`).toBe(who === 'applicant' || who === 'both' ? 'applies' : 'partly');
      }
    });
  it('every cloud asset in both companies carries the contract reminder; other assets do not', () => {
    for (const c of content.companies)
      for (const a of c.assets) expect(!!controlsFor(c, a, rules).cloudNote, a.id).toBe(a.category === 'Cloud');
  });
});

describe('control status', () => {
  const y = content.companies.find((c) => c.id === 'yorvale')!;
  const pc = y.assets.find((a) => a.id === 'a-shopfloor-pc')!;
  const updates = () => controlsFor(y, pc, rules).controls.find((c) => c.control === 'securityUpdates')!;
  const finding = pc.findings.find((f) => f.control === 'securityUpdates')!;

  it('an unfixed Module B finding is a gap that links to the fix in B2; the best fix makes it met', () => {
    const p = emptyCompanyProgress();
    const gap = controlStatus(y, pc, updates(), p)!;
    expect(gap.kind).toBe('gap');
    expect(gap.link?.href).toBe(b2Href(pc.id, finding.id));
    expect(gap.link?.href).toBe(`/essentials/controls/#fix-a-shopfloor-pc--${finding.id}`);
    const worse = finding.fixOptions.find((o) => o.verdict !== 'best')!;
    expect(controlStatus(y, pc, updates(), { ...p, fixes: { [findingKey(pc.id, finding.id)]: worse.id } })!.kind).toBe('gap');
    const best = finding.fixOptions.find((o) => o.verdict === 'best')!;
    expect(controlStatus(y, pc, updates(), { ...p, fixes: { [findingKey(pc.id, finding.id)]: best.id } })!.kind).toBe('met');
  });

  it('with no finding: not checked yet, a gap marked on the readiness sheet links to its row (B5), all rows ready is met', () => {
    const laptop = y.assets.find((a) => a.id === 'a-cad-ws' || a.category === 'IT' && !a.findings.some((f) => f.control === 'malwareProtection'))!;
    const mp = controlsFor(y, laptop, rules).controls.find((c) => c.control === 'malwareProtection')!;
    const p = emptyCompanyProgress();
    expect(controlStatus(y, laptop, mp, p)!.kind).toBe('notChecked');
    const gap = controlStatus(y, laptop, mp, { ...p, danzell: { notes: {}, status: { 'chk:mp-web': 'gap' } } })!;
    expect(gap).toMatchObject({ kind: 'gap', link: { href: b5Href('mp-web') } });
    expect(gap.link!.href).toBe('/danzell/#chk-mp-web');
    const ready = Object.fromEntries(mp.sheet.map((id) => [`chk:${id}`, 'ready' as const]));
    expect(controlStatus(y, laptop, mp, { ...p, danzell: { notes: {}, status: ready } })!.kind).toBe('met');
  });

  it('your own company: "yes" answers count as met (dummy data)', () => {
    const raw = sampleCompany();
    const own = CompanySchema.parse(raw);
    const laptop = own.assets.find((a) => a.category === 'IT' && !a.findings.some((f) => f.control === 'malwareProtection'))!;
    const qs = questions.filter((q) => q.control === 'malwareProtection' && q.appliesTo.includes('IT'));
    expect(qs.length).toBeGreaterThan(0);
    const withAnswers = { ...own, meta: { ...own.meta, readinessAnswers: { [laptop.id]: Object.fromEntries(qs.map((q) => [q.id, 'yes'])) } } } as Company;
    const mp = controlsFor(withAnswers, laptop, rules).controls.find((c) => c.control === 'malwareProtection')!;
    expect(controlStatus(withAnswers, laptop, mp, emptyCompanyProgress(), questions)!.kind).toBe('met');
  });
});
