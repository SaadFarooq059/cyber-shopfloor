import { describe, expect, it } from 'vitest';
import { loadValidContent } from '@/lib/content/load';
import { buildOwn } from '@/lib/own/build';
import { findingsFor, answeredCount, questionForFinding } from '@/lib/own/readiness';
import { draftProblems } from '@/lib/own/validate';
import { looksLikeRecord } from '@/lib/own/types';
import { CompanySchema, OwnCompanySchema } from '@/lib/schema/company';
import { DRAFT, READINESS } from '../fixtures/ownDraft';

const { own } = loadValidContent();

describe('own company (SPEC §19)', () => {
  it('builds a valid own company through the adapter: not fictional, id "my-…", progress-safe', () => {
    const r = buildOwn(DRAFT, READINESS, own, { now: new Date('2026-11-28T10:00:00Z') });
    if (!r.ok) throw new Error(r.errors.join('\n'));
    const c = r.record.company;
    expect(c.id).toBe('my-dummy-widgets-test-co');
    expect(c.isFictional).toBe(false);
    expect(c.meta?.ownCompany).toBe(true);
    expect(OwnCompanySchema.safeParse(c).success).toBe(true);
    // Bundled-content schema still refuses it: own data can never pass as bundled content.
    expect(CompanySchema.safeParse(c).success).toBe(false);
    expect(c.assets.find((a) => a.id === 'a-1')?.name).toBe('Office PCs (x6)');
    expect(c.people[0]?.name).toBe('Office Manager'); // job title stands in for the optional name
    expect(looksLikeRecord(r.record)).toBe(true);
  });

  it('turns readiness answers into Module B findings, and Module C follows them', () => {
    const r = buildOwn(DRAFT, READINESS, own);
    if (!r.ok) throw new Error(r.errors.join('\n'));
    const c = r.record.company;
    const pcs = c.assets.find((a) => a.id === 'a-1')!;
    expect(pcs.findings.map((f) => f.id).sort()).toEqual(['f-admin', 'f-malware-check', 'f-updates']);
    expect(c.assets.find((a) => a.id === 'a-3')!.findings.map((f) => f.control)).toEqual(['userAccessControl']);
    const dev = c.plus!.devices.find((d) => d.assetId === 'a-1')!;
    expect(dev.units).toBe(6);
    expect(dev.patching.finding).toBe('a-1/f-updates');
    expect(dev.separation.finding).toBe('a-1/f-admin');
    expect(c.plus!.cloud[0]?.finding).toBe('a-3/f-mfa');
    expect(questionForFinding('f-mfa', own)?.autoFail).toBe(true);
    expect(questionForFinding('f-malware-check', own)?.id).toBe('malware');
  });

  it('keeps the id when editing and makes new ids unique on the device', () => {
    const edit = buildOwn(DRAFT, READINESS, own, { id: 'my-kept' });
    expect(edit.ok && edit.record.id).toBe('my-kept');
    const again = buildOwn(DRAFT, {}, own, { takenIds: ['my-dummy-widgets-test-co'] });
    expect(again.ok && again.record.id).toBe('my-dummy-widgets-test-co-2');
  });

  it('gives friendly problems instead of quietly fixing a broken draft', () => {
    const broken = { ...DRAFT, name: ' ', assets: [{ ...DRAFT.assets[0]!, zoneId: 'nowhere' }] };
    const p = draftProblems(broken).map((x) => x.message);
    expect(p).toContain('Give your company a name (it stays on this device).');
    expect(p).toContain('"Office PCs": choose which area it is in.');
    const r = buildOwn(broken, {}, own);
    expect(r.ok).toBe(false);
  });

  it('"yes" gives no finding; unanswered questions count towards progress', () => {
    expect(findingsFor('Cloud', { mfa: 'yes', admin: 'yes', defaults: 'yes' }, own)).toEqual([]);
    const n = answeredCount(DRAFT.assets, READINESS, own);
    expect(n.answered).toBeLessThan(n.total);
  });
});

describe('own company JSON round trip', () => {
  it('export → import rebuilds the same company and refuses foreign files', async () => {
    const { importOwnJson } = await import('@/lib/own/json');
    const { ownExportText } = await import('@/lib/own/exportJson');
    const r = buildOwn(DRAFT, READINESS, own);
    if (!r.ok) throw new Error('build');
    const back = importOwnJson(ownExportText(r.record), own, []);
    expect(back.ok && back.record.company).toEqual(r.record.company);
    expect(importOwnJson('{"kind":"something-else"}', own, [])).toEqual({ ok: false, errors: ["This isn't a company file exported from the simulator."] });
    expect(importOwnJson('not json', own, []).ok).toBe(false);
  });
});
