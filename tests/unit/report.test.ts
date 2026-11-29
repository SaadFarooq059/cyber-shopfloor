import { describe, expect, it } from 'vitest';
import { loadValidContent } from '@/lib/content/load';
import { buildOwn } from '@/lib/own/build';
import { buildReport } from '@/lib/report/build';
import { emptyCompanyProgress } from '@/lib/engine/shapes';
import { DRAFT, READINESS } from '../fixtures/ownDraft';

const content = loadValidContent();
const built = buildOwn(DRAFT, READINESS, content.own);
if (!built.ok) throw new Error('fixture');
const company = built.record.company;
const base = { company, scenarios: content.scenarios, essentials: content.essentials, plus: content.plus, danzell: content.danzell, own: content.own, now: new Date('2026-11-28T09:00:00Z') };

describe('readiness report (SPEC §19.2)', () => {
  it('puts automatic-fail topics first in the action plan, with owners and dates', () => {
    const r = buildReport({ ...base, progress: emptyCompanyProgress() });
    const autoFail = r.plan.filter((p) => p.autoFail).map((p) => p.key);
    expect(autoFail.sort()).toEqual(['a-1/f-updates', 'a-3/f-mfa']);
    expect(r.plan.slice(0, 2).every((p) => p.autoFail)).toBe(true);
    expect(r.plan.find((p) => p.key === 'a-1/f-updates')).toMatchObject({ owner: 'Office Manager', date: '2026-12-12', why: 'Automatic-fail topic' });
    // "Not sure" checks come after the gaps of the same kind.
    expect(r.plan.at(-1)?.key).toBe('a-1/f-malware-check');
  });

  it('shows which CE Plus tests would fail and why, and follows Module B fixes', () => {
    const before = buildReport({ ...base, progress: emptyCompanyProgress() });
    const t = Object.fromEntries(before.plus.tests.map((x) => [x.id, x]));
    expect(t['CEP-02']).toMatchObject({ likely: 'fail', reasons: ['Office PCs (x6): Security updates not always installed within 14 days'] });
    expect(t['CEP-04']?.likely).toBe('fail');
    const fixed = { ...emptyCompanyProgress(), fixes: { 'a-1/f-updates': 'x1', 'a-3/f-mfa': 'x1' } };
    const after = buildReport({ ...base, progress: fixed });
    const t2 = Object.fromEntries(after.plus.tests.map((x) => [x.id, x]));
    expect(t2['CEP-02']?.likely).toBe('pass');
    expect(t2['CEP-04']?.likely).toBe('pass');
    expect(after.plan.some((p) => p.key === 'a-1/f-updates')).toBe(false);
  });

  it('rates Danzell sections from the gaps; edits to the plan are kept', () => {
    const progress = { ...emptyCompanyProgress(), report: { plan: { 'a-3/f-mfa': { owner: 'IT lead', date: '2027-01-05', done: true } } } };
    const r = buildReport({ ...base, progress });
    const s = Object.fromEntries(r.danzell.map((x) => [x.id, x.status]));
    expect(s).toMatchObject({ userAccessControl: 'gap', securityUpdates: 'gap', malwareProtection: 'check', scope: 'check' });
    expect(r.plan.find((p) => p.key === 'a-3/f-mfa')).toMatchObject({ owner: 'IT lead', date: '2027-01-05', done: true });
    expect(r.own).toBe(true);
  });
});
