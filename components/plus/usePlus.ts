'use client';

import { useMemo } from 'react';
import { useCompany, useCompanyProgress, useContent } from '@/components/providers/ContentProvider';
import { useProgress } from '@/lib/store/progress';
import {
  assessmentSample,
  emptyPlusProgress,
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
  const sample = useMemo(() => p.sample ?? [], [p.sample]);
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
  /** Starts (or restarts) assessment day with a new random sample. Clears C2 and C3 answers. */
  const start = () => {
    const seed = Math.floor(Math.random() * 2 ** 31);
    update((x) => ({ ...x, seed, sample: assessmentSample(company, seed, fixes), judgements: {}, checked: {}, retest: {}, retestDone: false }));
  };

  return {
    company,
    text,
    p,
    fixes,
    bPlayed: moduleBPlayed(fixes),
    available: !!company.plus,
    started,
    sample,
    allUnits,
    items,
    results,
    failed,
    options,
    allChecked: PLUS_TESTS.every((t) => p.checked[t]),
    update,
    start,
  };
}

export const TEST_SHORT: Record<PlusTestId, string> = {
  'CEP-01': 'External scan',
  'CEP-02': 'Patching',
  'CEP-03': 'Malware',
  'CEP-04': 'MFA',
  'CEP-05': 'Separation',
};
