/**
 * Module C results report (lib/plus/report.ts, lib/plus/exports.ts): verdict and reason, weaknesses with Danzell
 * section, severity, fix, owner and date, hidden weaknesses on devices that weren't sampled, the retest summary,
 * the prioritised plan, and the .xlsx export.
 */
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { loadValidContent } from '@/lib/content/load';
import { emptyPlusProgress } from '@/lib/engine/shapes';
import { assessmentSample, hiddenWeaknesses, PLUS_TESTS, type PlusProgress, type PlusTestId, type RetestOption } from '@/lib/engine/plus';
import { plusResults, SEVERITY_ORDER } from '@/lib/plus/report';
import { plusResultsXlsx } from '@/lib/plus/exports';

const content = loadValidContent();
const text = content.plus;
const options = text.retest.options as Record<PlusTestId, RetestOption[]>;
const yorvale = content.companies.find((c) => c.id === 'yorvale')!;
const today = new Date('2026-12-01T09:00:00Z');
const checked = Object.fromEntries(PLUS_TESTS.map((t) => [t, true])) as PlusProgress['checked'];
const day = (seed: number, extra: Partial<PlusProgress> = {}): PlusProgress => ({ ...emptyPlusProgress(), seed, checked, ...extra });

describe('Module C results report', () => {
  it('is empty before assessment day', () => {
    expect(plusResults({ company: yorvale, fixes: {}, p: emptyPlusProgress(), text })).toBeNull();
  });

  it('assessment day: verdict with a one-sentence reason, weaknesses with section, severity, fix and default dates', () => {
    const r = plusResults({ company: yorvale, fixes: {}, p: day(1), text, today })!;
    expect(r.stage).toBe('assessment');
    expect(r.code).toBe('000001');
    expect(r.verdict).toBe('fail');
    expect(r.reason).toMatch(/^\d of 5 tests failed on the sampled devices \(.+\); fix them everywhere before the retest\.$/);
    expect(r.tests).toHaveLength(5);
    expect(r.weaknesses.length).toBeGreaterThan(0);
    for (const w of r.weaknesses) {
      expect(w.section).toMatch(/^A[4-8] /);
      expect(w.fix.length).toBeGreaterThan(10);
      expect(w.zone).not.toBe('—');
      expect(['autoFail', 'high', 'medium']).toContain(w.severity);
      expect(w.date).toMatch(/^2026-12|^2027-0[12]/);
    }
    const patch = r.weaknesses.find((w) => w.test === 'CEP-02');
    if (patch) {
      expect(patch.severity).toBe('autoFail');
      expect(patch.date).toBe('2026-12-15'); // 14 days
    }
  });

  it('hidden weaknesses are exactly the problems on devices nobody tested', () => {
    const r = plusResults({ company: yorvale, fixes: {}, p: day(1), text, today })!;
    const expected = hiddenWeaknesses(yorvale, {}, assessmentSample(yorvale, 1, text.sampling.table)).map((h) => h.key);
    expect(r.hidden.map((h) => h.id)).toEqual(expected);
    expect(r.hidden.length).toBeGreaterThan(0);
    for (const h of r.hidden) expect(r.weaknesses.some((w) => w.device === h.device)).toBe(false);
  });

  it('the plan puts automatic-fail items first, and includes untested devices with the same problem', () => {
    const r = plusResults({ company: yorvale, fixes: {}, p: day(1), text, today })!;
    const order = r.plan.map((x) => SEVERITY_ORDER.indexOf(x.severity));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(r.plan[0]!.severity).toBe('autoFail');
    expect(r.plan.some((x) => x.hiddenDevices.length > 0)).toBe(true);
  });

  it('owner and date edits are kept', () => {
    const first = plusResults({ company: yorvale, fixes: {}, p: day(1), text, today })!.weaknesses[0]!;
    const r = plusResults({ company: yorvale, fixes: {}, p: day(1, { reportEdits: { [first.id]: { owner: 'IT supplier', date: '2027-01-05' } } }), text, today })!;
    expect(r.weaknesses[0]).toMatchObject({ owner: 'IT supplier', date: '2027-01-05' });
  });

  it('after a retest with the fix that covers every device: likely pass, and the found weaknesses are marked fixed', () => {
    const first = plusResults({ company: yorvale, fixes: {}, p: day(1), text, today })!;
    const failed = first.tests.filter((t) => t.result === 'fail').map((t) => t.id);
    const choices = Object.fromEntries(failed.map((t) => [t, options[t].find((o) => o.verdict === 'best')!.id]));
    const r = plusResults({ company: yorvale, fixes: {}, p: day(1, { retest: choices, retestDone: true }), text, today })!;
    expect(r.stage).toBe('retest');
    expect(r.verdict).toBe('pass');
    expect(r.certificateLost).toBe(false);
    expect(r.weaknesses.every((w) => w.status === 'fixed')).toBe(true);
    expect(r.retest!.rows.map((x) => x.test)).toEqual(failed);
    expect(r.retest!.rows.every((x) => x.scope === 'Every device and account')).toBe(true);
    expect(r.hidden).toEqual([]); // fixed everywhere
  });

  it('a failed retest says the Cyber Essentials certificate is lost too', () => {
    const r = plusResults({ company: yorvale, fixes: {}, p: day(1, { retestDone: true }), text, today })!;
    expect(r.verdict).toBe('fail');
    expect(r.certificateLost).toBe(true);
    expect(r.reason).toMatch(/certificate is lost too/);
  });

  it('exports every section to .xlsx with the disclaimer', async () => {
    const r = plusResults({ company: yorvale, fixes: {}, p: day(1, { retestDone: true }), text, today })!;
    const blob = await plusResultsXlsx(r, { company: yorvale.name, generatedAt: today.toISOString(), disclaimer: text.report.disclaimer, severity: text.report.severity });
    const wb = XLSX.read(new Uint8Array(await blob.arrayBuffer()), { type: 'array' });
    expect(wb.SheetNames).toEqual(['Summary', 'Results by test', 'Weaknesses found', 'Not tested (hidden)', 'Retest', 'Action plan']);
    const summary = XLSX.utils.sheet_to_json<string[]>(wb.Sheets.Summary!, { header: 1 });
    expect(summary.flat().join(' ')).toContain('A simulation, not a real assessment');
    expect(summary.flat().join(' ')).toContain('Cyber Essentials certificate also lost');
    const weak = XLSX.utils.sheet_to_json<string[]>(wb.Sheets['Weaknesses found']!, { header: 1 });
    expect(weak[0]).toEqual(['Device', 'Zone', 'Control (Danzell)', "What's wrong", 'Severity', 'Found by', 'Recommended fix', 'Owner', 'Target date', 'After retest']);
    expect(weak.length).toBe(r.weaknesses.length + 1);
  });

  it('works for Kestrelby too', () => {
    const k = content.companies.find((c) => c.id === 'kestrelby')!;
    const r = plusResults({ company: k, fixes: {}, p: day(77), text, today })!;
    expect(r.tests).toHaveLength(5);
    expect(['pass', 'fail']).toContain(r.verdict);
  });
});
