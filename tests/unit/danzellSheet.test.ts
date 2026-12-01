/**
 * The built-in Danzell readiness sheet (content/danzell.json → checks, lib/danzell/checks.ts): our own wording, by
 * section A1–A8, with the automatic-fail and must-meet checks flagged and statuses pre-filled from Module B or the
 * readiness answers of your own company (dummy data).
 */
import { describe, expect, it } from 'vitest';
import { loadValidContent } from '@/lib/content/load';
import { checkReadiness } from '@/lib/danzell/checks';
import { emptyCompanyProgress } from '@/lib/engine/shapes';
import { DANZELL_SECTIONS } from '@/lib/schema/danzell';
import { buildOwn } from '@/lib/own/build';
import { buildReport } from '@/lib/report/build';
import { DRAFT, READINESS } from '../fixtures/ownDraft';

const content = loadValidContent();
const d = content.danzell;
const yorvale = content.companies.find((c) => c.id === 'yorvale')!;
const status = (list: ReturnType<typeof checkReadiness>) => Object.fromEntries(list.map((c) => [c.id, c.status]));

describe('Danzell readiness sheet', () => {
  it('has checks for every section A1–A8, and flags the automatic-fail and must-meet requirements', () => {
    for (const s of DANZELL_SECTIONS) expect(d.checks.some((c) => c.section === s), s).toBe(true);
    expect(d.checks.filter((c) => c.autoFail).map((c) => c.autoFail).sort()).toEqual(['apps14', 'mfaCloud', 'osFirmware14']);
    expect(d.checks.filter((c) => c.mustMeet).map((c) => c.id)).toEqual(['su-supported']);
    expect(d.sheet.flags.map((f) => f.kind).sort()).toEqual(['autoFail', 'autoFail', 'mustMeet']);
  });

  it('is in our own words: no IASME question numbers, labelled by section', () => {
    for (const c of d.checks) expect(`${c.text} ${c.evidence}`, c.id).not.toMatch(/\bA\d+\.\d+\b/);
  });

  it('pre-fills statuses from the model and Module B, and follows the fixes', () => {
    const before = status(checkReadiness(yorvale, emptyCompanyProgress(), d));
    expect(before).toMatchObject({
      'su-os-14': 'gap',
      'su-supported': 'gap',
      'ua-mfa-cloud': 'gap',
      'fw-remote-admin': 'gap',
      'mp-on': 'gap',
      'ins-info': 'notAssessed',
      'org-details': 'check',
      'org-signer': 'check',
      'scope-cloud': 'check',
    });
    const fixes = { 'a-shopfloor-pc/f-sf-patch': 'x1', 'a-m365/f-mfa': 'x1' };
    const after = status(checkReadiness(yorvale, { ...emptyCompanyProgress(), fixes }, d));
    expect(after['ua-mfa-cloud']).toBe('ready');
  });

  it('pre-fills your own company from its readiness answers', () => {
    const built = buildOwn(DRAFT, READINESS, content.own);
    if (!built.ok) throw new Error('fixture');
    const s = status(checkReadiness(built.record.company, emptyCompanyProgress(), d));
    expect(s['su-os-14']).toBe('gap');
    expect(s['ua-mfa-cloud']).toBe('gap');
    expect(s['mp-on']).toBe('check');
  });

  it('appears in the readiness report with your own status, owner and date', () => {
    const progress = { ...emptyCompanyProgress(), danzell: { notes: {}, status: { 'chk:su-os-14': 'ready' as const }, owners: { 'chk:su-os-14': 'IT supplier' }, dates: { 'chk:su-os-14': '2027-01-10' } } };
    const r = buildReport({ company: yorvale, progress, scenarios: content.scenarios, essentials: content.essentials, plus: content.plus, danzell: d, now: new Date('2026-12-01T09:00:00Z') });
    expect(r.danzellSheet).toHaveLength(d.checks.length);
    expect(r.danzellSheet.find((c) => c.check.startsWith('High-risk or critical updates for operating systems'))).toMatchObject({ status: 'ready', owner: 'IT supplier', date: '2027-01-10', section: 'A6 – Security update management' });
  });
});
