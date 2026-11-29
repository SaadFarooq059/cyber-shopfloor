import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadValidContent } from '@/lib/content/load';
import { parseDanzell } from '@/lib/danzell/parse';
import { readWorkbook } from '@/lib/own/xlsx';

const { danzell } = loadValidContent();
const read = (f: string) => readWorkbook(new Uint8Array(fs.readFileSync(f)));

describe('Danzell upload parsing (SPEC §19.3, dummy fixtures only)', () => {
  it('finds the question columns by header and sections by heading rows; flags automatic-fail topics', async () => {
    const r = parseDanzell(await read('tests/fixtures/danzell-sample.xlsx'), danzell);
    if (r.mode !== 'questions') throw new Error(r.reason);
    expect(r.questions.map((q) => `${q.n}:${q.section}`)).toEqual([
      'A1.1:organisation',
      'A1.2:organisation',
      'A2.1:scope',
      'A3.1:insurance',
      'A4.1:firewalls',
      'A5.1:secureConfiguration',
      'A6.1:securityUpdates',
      'A6.4:securityUpdates',
      'A6.5:securityUpdates',
      'A7.1:userAccessControl',
      'A7.9:userAccessControl',
      'A7.16:userAccessControl',
      'A8.1:malwareProtection',
    ]);
    expect(r.questions.every((q) => q.how === 'heading')).toBe(true);
    // A7.9 is about MFA on an admin account, not a cloud service: not the automatic-fail topic.
    expect(Object.fromEntries(r.questions.filter((q) => q.autoFail).map((q) => [q.n, q.autoFail]))).toEqual({ 'A6.4': 'osFirmware14', 'A6.5': 'apps14', 'A7.16': 'mfaCloud' });
  });

  it('section structure of the April 2026 booklet: A1–A8, Insurance not assessed, three automatic-fail topics', () => {
    expect(danzell.sections.map((s) => `${s.prefixes.join('')} ${s.title}`)).toEqual([
      'A1 Your company',
      'A2 Scope of assessment',
      'A3 Insurance',
      'A4 Firewalls',
      'A5 Secure configuration',
      'A6 Security update management',
      'A7 User access control',
      'A8 Malware protection',
    ]);
    expect(danzell.sections.filter((s) => !s.assessed).map((s) => s.id)).toEqual(['insurance']);
    expect(danzell.autoFailTopics.map((t) => [t.id, t.section])).toEqual([
      ['osFirmware14', 'securityUpdates'],
      ['apps14', 'securityUpdates'],
      ['mfaCloud', 'userAccessControl'],
    ]);
  });

  it('matches automatic-fail topics by section and keywords, not exact numbers; numbers only break ties', () => {
    const rows = {
      Sheet1: [
        ['Question number', 'Question'],
        // Numbers moved from the booklet: still found by keywords.
        ['A6.7', 'Dummy: are firewall firmware and operating system critical updates applied within 14 days'],
        ['A6.8', 'Dummy: are application critical updates applied within 14 days'],
        ['A7.21', 'Dummy: is two-factor sign-in turned on for each cloud service'],
        // Matches both update topics by keywords: the expected number decides.
        ['A6.5', 'Dummy: are application and operating system updates applied within 14 days'],
        // MFA wording, wrong section (A4 is Firewalls): not flagged.
        ['A4.3', 'Dummy: is MFA used to reach the cloud firewall admin page'],
        ['A1.1', 'Dummy: what is the company called'],
      ],
    };
    const r = parseDanzell(rows, danzell);
    if (r.mode !== 'questions') throw new Error(r.reason);
    expect(Object.fromEntries(r.questions.map((q) => [q.n, q.autoFail ?? '-']))).toEqual({ 'A6.7': 'osFirmware14', 'A6.8': 'apps14', 'A7.21': 'mfaCloud', 'A6.5': 'apps14', 'A4.3': '-', 'A1.1': '-' });
  });

  it('without headers or headings: numbers by pattern, sections by prefix, then keywords', () => {
    const rows = {
      Sheet1: [
        ['x', 'something'],
        ['A4.1', 'Dummy question about the boundary firewall settings'],
        ['A4.2', 'Dummy question about inbound port rules on the router'],
        ['A6.3', 'Dummy question about installing updates within 14 days'],
        ['A7.9', 'Dummy question about multi-factor sign-in to cloud services'],
        ['9.1', 'Dummy question mentioning anti-malware software'],
      ],
    };
    const r = parseDanzell(rows, danzell);
    if (r.mode !== 'questions') throw new Error(r.reason);
    expect(r.questions.map((q) => [q.n, q.section, q.how])).toEqual([
      ['A4.1', 'firewalls', 'prefix'],
      ['A4.2', 'firewalls', 'prefix'],
      ['A6.3', 'securityUpdates', 'prefix'],
      ['A7.9', 'userAccessControl', 'prefix'],
      ['9.1', 'malwareProtection', 'keyword'],
    ]);
  });

  it('an unrecognised workbook falls back to sections only', async () => {
    const r = parseDanzell(await read('tests/fixtures/danzell-unrecognised.xlsx'), danzell);
    expect(r.mode).toBe('sections');
  });

  it('bundles no IASME question text: content/danzell.json has sections and keywords only', () => {
    const raw = fs.readFileSync('content/danzell.json', 'utf8');
    expect(raw).not.toMatch(/\?"/); // no question sentences
    expect(danzell.sections.every((s) => s.keywords.every((k) => k.split(' ').length <= 3))).toBe(true);
  });
});

describe('Danzell question status', () => {
  it('rates automatic-fail topics on their own, not by their whole section', async () => {
    const { buildOwn } = await import('@/lib/own/build');
    const { sectionReadiness, topicStatus } = await import('@/lib/danzell/sections');
    const { emptyCompanyProgress } = await import('@/lib/engine/shapes');
    const { DRAFT, READINESS } = await import('../fixtures/ownDraft');
    const c = loadValidContent();
    const b = buildOwn(DRAFT, READINESS, c.own);
    if (!b.ok) throw new Error('fixture');
    const p = emptyCompanyProgress();
    const sec = sectionReadiness(b.record.company, p, c.danzell, c.own).find((s) => s.id === 'securityUpdates');
    expect(sec?.status).toBe('gap');
    expect(topicStatus(b.record.company, p, 'osFirmware14', sec)).toBe('gap');
    expect(topicStatus(b.record.company, p, 'apps14', sec)).toBe('gap');
    expect(topicStatus(b.record.company, { ...p, fixes: { 'a-3/f-mfa': 'x1' } }, 'mfaCloud', undefined)).toBe('ready');
  });
});

describe('Danzell Insurance section', () => {
  it('is shown as not assessed, with the reason, whatever the company', async () => {
    const { sectionReadiness, topicStatus } = await import('@/lib/danzell/sections');
    const { emptyCompanyProgress } = await import('@/lib/engine/shapes');
    const c = loadValidContent();
    const company = c.companies[0]!;
    const ins = sectionReadiness(company, emptyCompanyProgress(), c.danzell).find((s) => s.id === 'insurance');
    expect(ins).toMatchObject({ status: 'notAssessed', assessed: false });
    expect(ins?.reasons.join(' ')).toMatch(/not a technical control/);
    expect(topicStatus(company, emptyCompanyProgress(), 'mfaCloud', ins)).toBe('notAssessed');
  });
});
