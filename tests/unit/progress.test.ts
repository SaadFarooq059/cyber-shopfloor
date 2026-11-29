import { describe, expect, it } from 'vitest';
import { CompanySchema, type Company } from '@/lib/schema';
import { loadValidContent } from '@/lib/content/load';
import {
  affectedAssetIds,
  assetStatuses,
  awarenessSummaries,
  emptyCompanyProgress,
  isoDatePlusDays,
  prefillAwarenessSheet,
  prefillEssentialsSheet,
  sessionMeters,
  weakestRef,
} from '@/lib/engine/progress';
import { findingKey } from '@/lib/engine/essentials';
import { sampleCompany } from './fixtures';

const content = loadValidContent();
const company = (): Company => CompanySchema.parse(sampleCompany());
const sc = (id: string) => content.scenarios.find((s) => s.id === id)!;

describe('asset states', () => {
  it('uses `affects` to pick assets, defaulting to the whole zone', () => {
    const c = company();
    expect(affectedAssetIds(sc('A4'), c).sort()).toEqual(['a-cnc-saw', 'a-weld-plc']);
    expect(affectedAssetIds(sc('A6'), c)).toEqual(['a-dispatch-tablet']);
  });
  it('marks risky runs compromised, best runs protected, and B2 fixes fixed / at risk', () => {
    const c = company();
    const p = emptyCompanyProgress();
    p.awareness.A4 = { actions: [{ type: 'next' }, { type: 'choose', choiceId: 'c4' }], flagTags: {}, completedAt: '2026-11-23' };
    p.awareness.A6 = {
      actions: [{ type: 'next' }, { type: 'sequence', order: ['stop', 'preserve', 'report', 'explain'] }, { type: 'choose', choiceId: 'c1' }],
      flagTags: {},
      completedAt: '2026-11-23',
    };
    p.fixes[findingKey('a-office-router', 'f-router-default')] = 'x1';
    const s = assetStatuses(c, content.scenarios, p);
    expect(s.get('a-cnc-saw')).toMatchObject({ state: 'compromised', label: 'Compromised' });
    expect(s.get('a-dispatch-tablet')?.state).toBe('atRisk'); // tablet finding still unresolved in B2
    expect(s.get('a-office-router')?.state).toBe('atRisk'); // 1 of 2 findings fixed
    p.fixes[findingKey('a-office-router', 'f-router-remote')] = 'x1';
    expect(assetStatuses(c, content.scenarios, p).get('a-office-router')).toMatchObject({ state: 'fixed', label: 'Fixed' });
  });
});

describe('debrief and action sheets', () => {
  it('summarises completed runs and finds the weakest learning aid section', () => {
    const c = company();
    const p = emptyCompanyProgress();
    p.awareness.A1 = { actions: [{ type: 'next' }, { type: 'choose', choiceId: 'c4' }], flagTags: { s1: { f1: 'unusual' } }, completedAt: 'x' };
    const sum = awarenessSummaries(c, content.scenarios, p);
    expect(sum).toHaveLength(1);
    expect(sum[0]!.flags).toMatchObject({ found: 1, total: 4 });
    expect(sum[0]!.scenario.steps.find((s) => s.id === 'o1')).toBeDefined();
    expect(sessionMeters(sum).production).toBe(20);
    expect(weakestRef(sum)).toBe('AW-02');
    expect(prefillAwarenessSheet(sum, content.actionSheets.awareness).behaviour).toBe(content.actionSheets.awareness.behaviourByRef['AW-02']);
    expect(prefillAwarenessSheet([], content.actionSheets.awareness).behaviour).toBe(content.actionSheets.awareness.defaultBehaviour);
  });
  it('pre-fills the readiness sheet from B1–B3', () => {
    const c = company();
    const p = emptyCompanyProgress();
    p.scope['a-finance-pc'] = 'in';
    p.questionnaire['q-scope'] = { personId: 'p-chris', evidence: [] };
    const sheet = prefillEssentialsSheet(c, p, content.actionSheets.essentials, new Date('2026-11-23T12:00:00Z'));
    expect(sheet.confirmedFact).toMatch(/^Finance PCs \(x3\) is in scope/);
    expect(sheet.gap).toMatch(/^Unresolved: /);
    expect(sheet.question).toMatch(/CNC panel saw controller/);
    expect(sheet.owner).toBe('Chris Dunn (Operations Manager & Cyber Security Champion)');
    expect(sheet.targetDate).toBe('2026-12-07');
    expect(isoDatePlusDays(1, new Date('2026-12-31T12:00:00Z'))).toBe('2027-01-01');
  });
});
