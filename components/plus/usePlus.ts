'use client';

import { useMemo } from 'react';
import { useCompany, useCompanyProgress, useContent } from '@/components/providers/ContentProvider';
import { useProgress } from '@/lib/store/progress';
import {
  drawSample,
  emptyPlusProgress,
  evaluateRetest,
  hiddenWeaknesses,
  parseSampleCode,
  randomSeed,
  sampleCode,
  itemsForTest,
  moduleBPlayed,
  PLUS_TESTS,
  testResult,
  units,
  type PlusItem,
  type PlusProgress,
  type PlusTestId,
  type Result,
  type RetestOption,
} from '@/lib/engine/plus';

const EMPTY = emptyPlusProgress();

/** Everything a Module C screen needs for the selected company, derived from saved progress. */
export function usePlus() {
  const company = useCompany();
  const progress = useCompanyProgress();
  const { plus: text } = useContent();
  const updatePlus = useProgress((s) => s.updatePlus);
  const p: PlusProgress = progress.plus ?? EMPTY;
  const fixes = progress.fixes;
  const table = text.sampling.table;
  // The sample is always worked out from the seed (the sample code), so a code replays it exactly.
  const entries = useMemo(() => (p.seed !== undefined ? drawSample(company, p.seed, table) : []), [company, p.seed, table]);
  const sample = useMemo(() => entries.map((e) => e.key), [entries]);
  const started = p.seed !== undefined && sample.length > 0;
  const allUnits = useMemo(() => units(company), [company]);

  const items = useMemo(() => {
    const out = {} as Record<PlusTestId, PlusItem[]>;
    for (const t of PLUS_TESTS) out[t] = started ? itemsForTest(company, t, sample, fixes) : [];
    return out;
  }, [company, sample, fixes, started]);
  const results = useMemo(() => Object.fromEntries(PLUS_TESTS.map((t) => [t, testResult(items[t])])) as Record<PlusTestId, Result>, [items]);
  const failed = PLUS_TESTS.filter((t) => started && results[t] === 'fail');
  const options = text.retest.options as Record<PlusTestId, RetestOption[]>;

  const update = (fn: (x: PlusProgress) => PlusProgress) => updatePlus(company.id, fn);
  /** Starts (or restarts) assessment day with a sample: a new random one, or a given seed. Clears C2 and C3 answers. */
  const start = (seed: number = randomSeed()) => {
    update((x) => ({ ...x, seed, sample: drawSample(company, seed, table).map((e) => e.key), judgements: {}, checked: {}, retest: {}, retestDone: false }));
  };
  /** Replays the sample for a code; false if the code isn't valid. */
  const replay = (code: string): boolean => {
    const seed = parseSampleCode(code);
    if (seed === null) return false;
    start(seed);
    return true;
  };
  const failedKey = failed.join();
  const retest = useMemo(
    () => (p.retestDone && p.seed !== undefined && failed.length ? evaluateRetest(company, fixes, p.seed, failed, p.retest, options, table) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [p.retestDone, p.seed, company, fixes, failedKey, p.retest, options, table],
  );
  /** Weaknesses on devices nobody tested: after day one, or after the retest. */
  const hidden = useMemo(
    () => (started ? hiddenWeaknesses(company, fixes, retest ? [...new Set([...sample, ...retest.checked])] : sample, retest?.fixed) : []),
    [started, company, fixes, sample, retest],
  );

  return {
    company,
    text,
    p,
    fixes,
    bPlayed: moduleBPlayed(fixes),
    available: !!company.plus,
    started,
    sample,
    entries,
    code: p.seed !== undefined ? sampleCode(p.seed) : null,
    table,
    allUnits,
    items,
    results,
    failed,
    options,
    allChecked: PLUS_TESTS.every((t) => p.checked[t]),
    update,
    start,
    replay,
    retest,
    hidden,
  };
}

export const TEST_SHORT: Record<PlusTestId, string> = {
  'CEP-01': 'External scan',
  'CEP-02': 'Patching',
  'CEP-03': 'Malware',
  'CEP-04': 'MFA',
  'CEP-05': 'Separation',
};
