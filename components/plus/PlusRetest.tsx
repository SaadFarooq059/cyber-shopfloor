'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useMemo, useRef, useState } from 'react';
import type { PlusEvent } from './PlusScene';

// The factory with the retest spotlight loads with the 3D view.
const PlusScene = dynamic(() => import('./PlusScene'), { ssr: false, loading: () => <div className="h-[280px] border border-border-strong bg-surface lg:h-[360px]" /> });
import { FullScreenRoot } from '@/components/ui/FullScreen';
import { SelectedAssetNote, useSceneSelection } from '@/components/fx/SelectedAsset';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pill } from '@/components/ui/Pill';
import { RefChip } from '@/components/ui/RefChip';
import { evaluateRetest, retestBudget, retestSpent, type PlusTestId } from '@/lib/engine/plus';
import { usePlus } from './usePlus';
import { PlusMain } from './PlusMain';

const VERDICT_TEXT = { best: 'Fixes it everywhere', sampleOnly: 'Fixes the sampled devices only', ineffective: 'Doesn’t fix it' } as const;

/** C3 — pick fixes within a limited budget, then see the retest (original sample + new random sample). */
export function PlusRetest({ presenter = false }: { presenter?: boolean }) {
  const { company, text, p, started, allChecked, failed, items, options, allUnits, fixes, update, available, retest: report, table, code } = usePlus();
  const budget = retestBudget(failed, options);
  const spent = retestSpent(p.retest, options, failed);
  const allChosen = failed.every((t) => p.retest[t]);
  const label = (k: string) => allUnits.find((u) => u.key === k)?.label ?? k;
  const [events, setEvents] = useState<PlusEvent[]>([]);
  const n = useRef(0);
  const callBack = () => {
    update((x) => ({ ...x, retestDone: true }));
    if (p.seed !== undefined) {
      const r = evaluateRetest(company, fixes, p.seed, failed, p.retest, options, table);
      setEvents((e) => [...e, { key: `r${++n.current}`, kind: 'retest', newSample: r.newSample.map((x) => x.key) }]);
    }
  };
  const highlight = useMemo(() => {
    const m = new Map<string, string>();
    if (!report) return m;
    const asset = (k: string) => allUnits.find((u) => u.key === k)?.assetId;
    for (const k of report.originalFailures) {
      const a = asset(k);
      if (a) m.set(a, 'Failed before');
    }
    for (const e of report.newSample) {
      const a = asset(e.key);
      if (a) m.set(a, m.has(a) ? 'Failed before + new' : 'New sample');
    }
    return m;
  }, [report, allUnits]);

  const pick = useSceneSelection();
  const choose = (t: PlusTestId, id: string) => update((x) => ({ ...x, retest: { ...x.retest, [t]: id }, retestDone: false }));
  const affordable = (t: PlusTestId, cost: number) => spent - (options[t].find((o) => o.id === p.retest[t])?.cost ?? 0) + cost <= budget;

  return (
    <PlusMain presenter={presenter}>
      {!presenter && (
        <nav aria-label="Breadcrumb" className="mono mb-3 text-xs uppercase">
          <Link className="link" href="/plus/">
            Module C
          </Link>{' '}
          / C3
        </nav>
      )}
      <PageHeader mark="C3" eyebrow={`Module C · step 3 of 4 · ${company.name}`} title="Fix the failures and face the retest">
        <p className="text-fg">{text.retest.intro}</p>
        <p className="mt-3">
          <RefChip id="CEP-07" />
        </p>
      </PageHeader>

      <ul className="mt-6 max-w-[80ch] border border-l-4 border-border border-l-fg bg-surface">
        {text.retest.rules.map((r, i) => (
          <li key={r} className={`grid grid-cols-[2.5rem_1fr] px-3 py-2 ${i ? 'border-t border-border' : ''}`}>
            <span className="mono font-semibold text-muted">{String(i + 1).padStart(2, '0')}</span>
            <span>{r}</span>
          </li>
        ))}
      </ul>

      {!available ? (
        <p className="mt-6">Module C isn’t available for this company model.</p>
      ) : !started || !allChecked ? (
        <p className="mt-6">
          Finish{' '}
          <Link className="link" href="/plus/assessment/">
            C2, assessment day
          </Link>{' '}
          first: the retest depends on what failed.
        </p>
      ) : failed.length === 0 ? (
        <p className="mt-6">
          Nothing failed, so there’s no retest. <Link className="link" href="/action-sheet/?v=plus">Open the Plus action sheet</Link>.
        </p>
      ) : (
        <FullScreenRoot label="The retest" shortcut={presenter ? 'shift+f' : 'f'} className="mt-6">
          <div className="border-b border-border bg-bg pb-2" data-fs-sticky="">
            <p className="mono text-lg font-bold" role="status">
              {text.retest.budgetLabel}: {spent} of {budget} used
            </p>
            {report && <SelectedAssetNote company={company} selected={pick.selected} detail={pick.selected ? (highlight.get(pick.selected) ?? 'not checked at the retest') : undefined} onClear={pick.clear} />}
            <div className="mt-1 h-3 w-full max-w-md border border-border-strong bg-surface-2" aria-hidden="true">
              <div className={`h-full ${spent >= budget ? 'bg-warn' : 'bg-border-strong'}`} style={{ width: `${Math.min(100, budget ? (spent / budget) * 100 : 0)}%` }} />
            </div>
          </div>

          <ol className="mt-2">
            {failed.map((t) => {
              const failing = items[t].filter((i) => i.result === 'fail');
              return (
                <li key={t} className="grid gap-x-6 gap-y-3 border-b border-border py-6 md:grid-cols-[minmax(5rem,9rem)_1fr]">
                  <span className="secnum text-[2rem]" aria-hidden="true">
                    {t}
                  </span>
                  <fieldset className="min-w-0 max-w-4xl">
                    <legend className="h2">
                      <span className="sr-only">{t}: </span>
                      {text.tests[t].title} failed
                    </legend>
                    <p className="mono mt-1 text-xs uppercase text-muted">Failed on: {failing.map((i) => i.label).join(' · ')}</p>
                    <div className="mt-3 grid gap-2">
                      {options[t].map((o) => {
                        const selected = p.retest[t] === o.id;
                        const ok = selected || affordable(t, o.cost);
                        return (
                          <label
                            key={o.id}
                            className={`choice flex cursor-pointer items-start gap-3 border p-2.5 ${selected ? 'border-2 border-fg bg-surface-2' : 'border-border-strong bg-surface hover:border-fg'} ${ok ? '' : 'cursor-not-allowed opacity-60'}`}
                          >
                            <input type="radio" className="mt-1 h-5 w-5 shrink-0 accent-[var(--primary)]" name={`r-${t}`} checked={selected} disabled={!ok} onChange={() => choose(t, o.id)} />
                            <span>
                              {o.label}
                              <span className="mono block text-xs uppercase text-muted">
                                {o.cost} day{o.cost === 1 ? '' : 's'} of IT time{!ok && ' · not enough time left'}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                </li>
              );
            })}
          </ol>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-primary btn-lg" disabled={!allChosen} onClick={callBack}>
              Call the assessor back for the retest
            </button>
            {!allChosen && <span className="text-sm text-muted">Pick a fix for every failed test first.</span>}
          </div>

          {report && (
            <div className="mt-8 max-w-4xl" data-fs-scene="">
              <PlusScene events={events} highlight={highlight} presenter={presenter} className="relative h-[280px] lg:h-[360px]" selectedAsset={pick.selected} onSelectAsset={pick.onSelectAsset} />
            </div>
          )}
          {report && (
            <section aria-labelledby="retest-result" className="mt-6" aria-live="polite">
              <div className={`border border-l-4 bg-surface p-4 ${report.awarded ? 'border-l-ok' : 'border-l-bad-bar'}`}>
                <p className="eyebrow">Retest result</p>
                <h2 id="retest-result" className="h1 mt-1 text-[2rem]">
                  {report.awarded ? 'Cyber Essentials Plus awarded' : 'Second failure'}
                </h2>
                {report.certificateLost && (
                  <p className="mt-2 inline-flex items-center gap-2 border-2 border-fg bg-[var(--bad)] px-3 py-1 text-lg font-bold text-[var(--bad-on)]" data-testid="certificate-lost">
                    <span aria-hidden="true">▲</span>
                    {text.retest.certificateLost}
                  </p>
                )}
                <p className="mono mt-2 text-xs uppercase text-muted">Sample code {code} · the retest sample follows from it</p>
                <p className="mt-2 flex flex-wrap items-center gap-2">
                  <Pill tone={report.awarded ? 'ok' : 'bad'} large>
                    {report.awarded ? 'Passed' : 'Failed'}
                  </Pill>
                  <span>{report.awarded ? text.retest.awarded : text.retest.notAwarded}</span>
                </p>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="border border-border bg-surface" data-testid="retest-original">
                  <h3 className="eyebrow panel-h">Failed last time · checked again</h3>
                  <ul className="px-3 py-2 text-sm">
                    {report.originalFailures.length ? report.originalFailures.map((k) => <li key={k} className="mono">{label(k)}</li>) : <li>Only the external scan failed: it is run again in full.</li>}
                  </ul>
                </div>
                <div className="border border-border-strong bg-surface" data-testid="retest-new">
                  <h3 className="eyebrow panel-h">New random sample · different devices, same groups</h3>
                  <ul className="px-3 py-2 text-sm">
                    {report.newSample.map((e) => (
                      <li key={e.key} className="py-0.5">
                        <span className="mono">{label(e.key)}</span>
                        <span className="block text-muted">{e.reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <table className="table mt-4">
                <caption className="sr-only">Retest result by test</caption>
                <thead>
                  <tr>
                    <th scope="col">Test</th>
                    <th scope="col">Your fix</th>
                    <th scope="col">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {report.outcomes.map((o) => (
                    <tr key={o.test}>
                      <td className="align-top">
                        <span className="mono font-semibold">{o.test}</span> {text.tests[o.test].title}
                      </td>
                      <td className="align-top">
                        {o.option?.label ?? 'None'}
                        {o.option && <span className="mono block text-xs uppercase text-muted">{VERDICT_TEXT[o.option.verdict]}</span>}
                      </td>
                      <td className="align-top">
                        <Pill tone={o.result === 'pass' ? 'ok' : 'bad'}>{o.result === 'pass' ? 'Pass' : 'Fail'}</Pill>
                        <p className="mt-1 text-sm">{o.explanation}</p>
                        {o.stillFailing.length > 0 && <p className="mono mt-1 text-xs uppercase">Still failing: {o.stillFailing.map(label).join(' · ')}</p>}
                        {o.missed.length > 0 && <p className="mt-1 text-sm">Not checked, still unfixed: {o.missed.map(label).join(' · ')}</p>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {!presenter && (
                <div className="mt-6 flex flex-wrap gap-2">
                  <Link className="btn btn-primary" href="/plus/report/">
                    See the results report
                  </Link>
                  <Link className="btn" href="/action-sheet/?v=plus">
                    Next: C4, the Plus action sheet
                  </Link>
                  <button type="button" className="btn" onClick={() => update((x) => ({ ...x, retestDone: false }))}>
                    Try different fixes
                  </button>
                </div>
              )}
            </section>
          )}
        </FullScreenRoot>
      )}
    </PlusMain>
  );
}
