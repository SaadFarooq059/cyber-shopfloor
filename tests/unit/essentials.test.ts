import { describe, expect, it } from 'vitest';
import { CompanySchema, type Company } from '@/lib/schema';
import { loadValidContent } from '@/lib/content/load';
import {
  assessableFindings,
  budgetFor,
  budgetUsed,
  canAfford,
  checkQuestionnaire,
  controlReadiness,
  costOfAllBest,
  findingKey,
  scopeVerdict,
  unresolvedFindings,
} from '@/lib/engine/essentials';
import { sampleCompany } from './fixtures';

const company = (): Company => CompanySchema.parse(sampleCompany());
const { essentials } = loadValidContent();
const asset = (c: Company, id: string) => c.assets.find((a) => a.id === id)!;

describe('B1 scope feedback', () => {
  it('rewards "check / seek advice" for uncertain OT and accepts confident answers with a caveat', () => {
    const saw = asset(company(), 'a-cnc-saw');
    expect(scopeVerdict(saw, 'advice').verdict).toBe('best');
    const conf = scopeVerdict(saw, 'out');
    expect(conf.verdict).toBe('acceptable');
    expect(conf.message).toMatch(/confirm against the scheme rules/);
  });
  it('marks a likely in-scope asset placed out of scope as incorrect', () => {
    const pc = asset(company(), 'a-finance-pc');
    expect(scopeVerdict(pc, 'in').verdict).toBe('best');
    expect(scopeVerdict(pc, 'advice').verdict).toBe('acceptable');
    expect(scopeVerdict(pc, 'out').verdict).toBe('incorrect');
  });
});

describe('B2 readiness', () => {
  it('starts at 0% with every finding unresolved', () => {
    const c = company();
    const r = controlReadiness(c, {});
    expect(r.every((x) => x.percent === 0 || x.percent === null)).toBe(true);
    expect(unresolvedFindings(c, {})).toHaveLength(assessableFindings(c).length);
  });
  it('gives full credit for best and half for acceptable', () => {
    const c = company();
    const fixes = {
      [findingKey('a-office-router', 'f-router-remote')]: 'x1', // firewalls best
      [findingKey('a-remote-tool', 'f-remote-always')]: 'x2', // firewalls acceptable
    };
    const fw = controlReadiness(c, fixes).find((x) => x.control === 'firewalls')!;
    expect(fw).toMatchObject({ total: 2, best: 1, acceptable: 1, percent: 75 });
  });
  it('tracks the budget and refuses fixes that would overspend', () => {
    const c = company();
    expect(costOfAllBest(c)).toBe(21);
    expect(budgetFor(c, essentials)).toBe(16); // 80% of 21, rounded down
    expect(budgetFor({ ...c, readinessBudget: 30 }, essentials)).toBe(30); // a company's own budget wins
    const k = findingKey('a-finance-pc', 'f-fin-admin');
    expect(budgetUsed(c, { [k]: 'x1' })).toBe(3);
    expect(canAfford(c, {}, 2, k, 'x1')).toBe(false);
    expect(canAfford(c, { [k]: 'x2' }, 3, k, 'x1')).toBe(true); // swapping refunds the old option
  });
  it('excludes findings on assets that are normally out of scope', () => {
    const c = company();
    asset(c, 'a-finance-pc').scopeHint = 'likelyOutOfScope';
    expect(assessableFindings(c).some((r) => r.asset.id === 'a-finance-pc')).toBe(false);
  });
});

describe('B3 questionnaire checks', () => {
  it('requires a board-level person for the declaration and warns about assumptions', () => {
    const c = company();
    const checks = checkQuestionnaire(c, essentials, {
      'q-declaration': { personId: 'p-chris', evidence: ['ev-assumption'] },
      'q-controls': { personId: 'p-chris', evidence: ['ev-patch'] },
    });
    const decl = checks.find((x) => x.sectionId === 'q-declaration')!;
    expect(decl.personOk).toBe(false);
    expect(decl.messages.map((m) => m.text).join(' ')).toMatch(/board-level/);
    expect(decl.messages.map((m) => m.text).join(' ')).toMatch(/assumption is not evidence/i);
    expect(checks.find((x) => x.sectionId === 'q-controls')!.messages.every((m) => m.tone === 'good')).toBe(true);
    const ok = checkQuestionnaire(c, essentials, { 'q-declaration': { personId: 'p-sarah', evidence: ['ev-board'] } });
    expect(ok.find((x) => x.sectionId === 'q-declaration')!.personOk).toBe(true);
  });
});

describe('Cyber Essentials v3.3 content rules', () => {
  const content = loadValidContent();
  it('no company offers partial MFA as anything better than ineffective', async () => {
    const { companyProblems } = await import('@/lib/content/validate');
    for (const co of content.companies) expect(companyProblems(co), co.id).toEqual([]);
    const y = content.companies.find((x) => x.id === 'yorvale')!;
    const opt = y.assets.find((a) => a.id === 'a-m365')!.findings[0]!.fixOptions.find((o) => o.id === 'x2')!;
    expect(opt).toMatchObject({ verdict: 'ineffective' });
    expect(opt.feedback).toMatch(/MFA on all cloud service accounts/);
  });
  it('flags a partial-MFA option that is not marked ineffective', async () => {
    const { companyProblems } = await import('@/lib/content/validate');
    const c = company();
    c.assets.find((a) => a.id === 'a-m365')!.findings[0]!.fixOptions[1]!.verdict = 'acceptable';
    expect(companyProblems(c)).toHaveLength(1);
  });
  it('the update and MFA learning aid summaries state the automatic-fail rules', () => {
    const ref = (id: string) => content.learningAidRefs.find((r) => r.id === id)!.summary;
    expect(ref('CE-03-SU')).toMatch(/14 days of release.*firmware.*applications.*automatic fail/s);
    expect(ref('CE-03-UA')).toMatch(/every cloud service.*automatic fail/s);
  });
  it('A6: switching off is risky and the best answer leaves disconnection to procedure and management', () => {
    const a6 = content.scenarios.find((s) => s.id === 'A6')!;
    const d1 = a6.steps.find((s) => s.id === 'd1')!;
    if (d1.type !== 'decision') throw new Error('d1 should be a decision');
    expect(d1.choices.find((c) => /Switch it off/.test(c.label))!.verdict).toBe('risky');
    const best = d1.choices.find((c) => c.verdict === 'best')!;
    expect(best.label).toMatch(/Don't switch it off or try to fix it/);
    expect(best.label).toMatch(/disconnect.*only|Only disconnect/i);
    expect(best.feedback).toMatch(/belongs to management/);
  });
});
