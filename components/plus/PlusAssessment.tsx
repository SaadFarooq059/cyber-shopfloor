'use client';

import Link from 'next/link';
import { ResourceLinks } from '@/components/resources/ResourceLinks';
import dynamic from 'next/dynamic';
import { useMemo, useRef, useState } from 'react';
import type { PlusEvent } from './PlusScene';
import { FullScreenRoot } from '@/components/ui/FullScreen';
import { revealInPanel, SelectedAssetNote, useSceneSelection } from '@/components/fx/SelectedAsset';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pill } from '@/components/ui/Pill';
import { RefChip } from '@/components/ui/RefChip';
import { PLUS_TESTS, type PlusItem, type PlusTestId, type Result } from '@/lib/engine/plus';
import type { AssetStatus } from '@/lib/engine/progress';
import { PlusEvidence } from './PlusEvidence';
import { TEST_SHORT, usePlus } from './usePlus';
import { PlusMain } from './PlusMain';

// The factory and the assessor's checks load with the 3D view, after the page text.
const PlusScene = dynamic(() => import('./PlusScene'), { ssr: false, loading: () => <div className="h-[300px] border border-border-strong bg-surface lg:h-[440px]" /> });

/** C2 — assessment day: the assessor walks the factory; the learner judges each of the five tests (SPEC §17). */
export function PlusAssessment({ presenter = false }: { presenter?: boolean }) {
  const plus = usePlus();
  const { company, text, p, started, sample, entries, code, allUnits, items, results, update, start, replay, available, allChecked, failed, bPlayed, hidden } = plus;
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [test, setTest] = useState<PlusTestId>(PLUS_TESTS.find((t) => !p.checked[t]) ?? 'CEP-01');
  const [activeAsset, setActiveAsset] = useState<string | null | undefined>(undefined);
  const panel = useRef<HTMLHeadingElement>(null);
  const [events, setEvents] = useState<PlusEvent[]>([]);
  const n = useRef(0);
  const push = (...e: (PlusEvent extends infer T ? (T extends { key: string } ? Omit<T, 'key'> : never) : never)[]) =>
    setEvents((list) => [...list, ...e.map((x) => ({ ...x, key: `c${++n.current}` }) as PlusEvent)]);
  /** New sample: the spotlight picks it, then the current test's check plays. */
  const begin = () => {
    start();
    setCodeError(null);
    push({ kind: 'sample' }, { kind: 'test', test });
  };
  /** Replays the sample for a typed code (the trainer reads it out, everyone gets the same devices). */
  const applyCode = () => {
    if (!replay(codeInput)) {
      setCodeError('That isn’t a sample code: 6 letters and numbers, like 7K2QXM.');
      return;
    }
    setCodeError(null);
    setCodeInput('');
    push({ kind: 'sample' }, { kind: 'test', test });
  };
  const codeForm = (
    <form
      className="mt-3 flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        applyCode();
      }}
    >
      <label className="block">
        <span className="text-sm font-semibold">Replay a sample code</span>
        <input
          className="field mono mt-1 w-40 uppercase"
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          maxLength={8}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!!codeError}
          aria-describedby={codeError ? 'code-error' : undefined}
          placeholder="e.g. 7K2QXM"
        />
      </label>
      <button type="submit" className="btn btn-sm" disabled={!codeInput.trim()}>
        Use this code
      </button>
      {codeError && (
        <p id="code-error" className="w-full text-sm font-semibold text-bad" role="alert">
          {codeError}
        </p>
      )}
    </form>
  );
  const list = items[test];
  const checked = !!p.checked[test];
  const t = text.tests[test];
  const answered = list.filter((i) => p.judgements[i.key]).length;

  // Sampled devices are bracketed on the factory floor; checked tests mark their results.
  const highlight = useMemo(() => {
    const m = new Map<string, string>();
    for (const key of sample) {
      const u = allUnits.find((x) => x.key === key);
      if (!u) continue;
      const n = sample.filter((k) => allUnits.find((x) => x.key === k)?.assetId === u.assetId).length;
      m.set(u.assetId, n > 1 ? `Sampled ×${n}` : 'Sampled');
    }
    return m;
  }, [sample, allUnits]);
  const statuses = useMemo(() => {
    const m = new Map<string, AssetStatus>();
    for (const tid of PLUS_TESTS) {
      if (!p.checked[tid]) continue;
      for (const i of items[tid]) {
        if (!i.assetId) continue;
        const prev = m.get(i.assetId);
        if (i.result === 'fail') m.set(i.assetId, { state: 'compromised', label: `Fail ${tid}`, reasons: [i.reason] });
        else if (!prev) m.set(i.assetId, { state: 'fixed', label: 'Pass', reasons: [i.reason] });
      }
    }
    return m;
  }, [items, p.checked]);
  // Clicking a device in the 3D view (full screen): the assessor walks to it, and its rows in this test come into view.
  const pick = useSceneSelection((id) => {
    setActiveAsset(id);
    const row = list.find((i) => i.assetId === id);
    if (row) revealInPanel(`plus-item-${row.key}`);
  });
  const pickedUnits = pick.selected ? sample.filter((k) => allUnits.find((u) => u.key === k)?.assetId === pick.selected).length : 0;
  const pickedInTest = pick.selected ? list.some((i) => i.assetId === pick.selected) : false;
  const assessorAt = activeAsset !== undefined ? activeAsset : (list[0]?.assetId ?? null);

  const judge = (key: string, r: Result) => update((x) => ({ ...x, judgements: { ...x.judgements, [key]: r } }));
  const check = () => update((x) => ({ ...x, checked: { ...x.checked, [test]: true } }));
  const go = (next: PlusTestId) => {
    setTest(next);
    setActiveAsset(undefined);
    if (next !== test) push({ kind: 'test', test: next });
    requestAnimationFrame(() => panel.current?.focus());
  };
  const nextTest = PLUS_TESTS[PLUS_TESTS.indexOf(test) + 1];

  if (!available) {
    return (
      <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
        <PageHeader mark="C2" eyebrow="Module C · step 2 of 4" title="Assessment day" />
        <p className="mt-4">Module C isn’t available for this company model.</p>
      </main>
    );
  }

  return (
    <PlusMain presenter={presenter}>
      {!presenter && (
        <nav aria-label="Breadcrumb" className="mono mb-3 text-xs uppercase">
          <Link className="link" href="/plus/">
            Module C
          </Link>{' '}
          / C2
        </nav>
      )}
      <PageHeader mark="C2" eyebrow={`Module C · step 2 of 4 · ${company.name}`} title="Assessment day">
        <p className="text-fg">{text.assessment.intro}</p>
        <p className="mt-2 text-sm">
          {bPlayed ? 'Results follow your fixes in Module B.' : 'Module B hasn’t been played, so the company is tested as it stands.'}
        </p>
      </PageHeader>

      {!started ? (
        <div className="mt-6 max-w-2xl border border-border-strong bg-surface p-4">
          <p className="font-semibold">The assessor is on site.</p>
          <p className="mt-1 text-muted">
            They’ll group your {allUnits.length} in-scope devices and cloud services by type and operating system, pick at random from every group, then run the five tests.
          </p>
          <button type="button" className="btn btn-primary mt-3" onClick={begin}>
            Let the assessor pick the sample
          </button>
          {codeForm}
        </div>
      ) : (
        <FullScreenRoot label="The assessment" shortcut={presenter ? 'shift+f' : 'f'} className="mt-6 [&>[data-fs-panel]>div]:mt-0">
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]" data-fs-stack="">
            {/* The factory stays in view: the assessor walks to each device. */}
            <div className="min-w-0 lg:sticky lg:top-16 lg:h-fit">
              <div data-fs-scene="">
                <PlusScene events={events} statuses={statuses} highlight={highlight} assessorAt={assessorAt} presenter={presenter} selectedAsset={pick.selected} onSelectAsset={pick.onSelectAsset} />
              </div>
              <div className="mt-3 scroll-mt-16 border border-border bg-surface" id="assessor-sample">
                <div className="panel-h">
                  <h2 className="eyebrow">
                    The assessor’s sample · {sample.length} of {allUnits.length}
                  </h2>
                  <p className="mono text-sm font-bold" data-testid="sample-code">
                    Sample code <span className="border-2 border-fg bg-brand px-1.5 text-brand-fg">{code}</span>
                  </p>
                </div>
                <ul className="px-3 py-2 text-sm" data-testid="sample-list" data-fs-scroll="" tabIndex={0} aria-label="Why each device was picked">
                  {entries.map((e) => (
                    <li key={e.key} className="border-b border-border py-1 last:border-b-0">
                      <span className="mono font-semibold">{allUnits.find((u) => u.key === e.key)?.label}</span>
                      <span className="block text-muted">{e.reason}</span>
                    </li>
                  ))}
                </ul>
                <div className="border-t border-border px-3 py-2">
                  <p className="text-sm text-muted">{text.assessment.sampleNote}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button type="button" className="btn btn-sm" onClick={begin}>
                      Re-roll sample
                    </button>
                    <span className="text-xs text-muted">Re-rolling or replaying clears your answers on this page.</span>
                  </div>
                  {codeForm}
                </div>
              </div>
            </div>
  
            <div className="min-w-0" data-fs-order="first">
              {/* Full screen only: the sample code stays in sight above the tests. */}
              <div className="fs-only flex-col" data-fs-sticky="">
              <p className="mono flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold" data-testid="fs-sample-code">
                <span>
                  Sample code <span className="border-2 border-fg bg-brand px-1.5 text-brand-fg">{code}</span>
                </span>
                <span className="font-normal">
                  {sample.length} of {allUnits.length} devices
                </span>
                <a className="link font-normal" href="#assessor-sample">
                  Why these devices
                </a>
              </p>
              <SelectedAssetNote
                company={company}
                selected={pick.selected}
                detail={`${pickedUnits ? `in the sample${pickedUnits > 1 ? ` ×${pickedUnits}` : ''}` : 'not in the sample'}${pickedInTest ? `, checked in ${test}` : `, not checked in ${test}`}`}
                onClear={pick.clear}
              />
              </div>
              <div role="group" aria-label="Tests" className="grid grid-cols-5 border border-border-strong bg-surface">
                {PLUS_TESTS.map((tid, i) => (
                  <button
                    key={tid}
                    type="button"
                    aria-pressed={tid === test}
                    onClick={() => go(tid)}
                    className={`flex min-h-12 flex-col items-center justify-center px-1 py-1 text-center ${i ? 'border-l border-border-strong' : ''} ${tid === test ? 'bg-primary text-primary-fg' : 'hover:bg-surface-2'}`}
                  >
                    <span className="mono flex items-center gap-1 text-xs font-semibold">
                      {tid}
                      {p.checked[tid] && (
                        <span aria-label={results[tid] === 'fail' ? ', failed' : ', passed'} className={tid === test ? '' : results[tid] === 'fail' ? 'text-bad' : 'text-ok-strong'}>
                          {results[tid] === 'fail' ? '▲' : '✓'}
                        </span>
                      )}
                    </span>
                    <span className="hidden whitespace-nowrap text-xs font-semibold sm:block">{TEST_SHORT[tid]}</span>
                  </button>
                ))}
              </div>
  
              <section aria-labelledby="test-heading" className="mt-4 border border-border-strong bg-surface">
                <div className="panel-h">
                  <p className="eyebrow">
                    {test} · test {PLUS_TESTS.indexOf(test) + 1} of 5
                  </p>
                  <RefChip id={t.ref} compact />
                </div>
                <div className="p-4">
                  <h2 id="test-heading" ref={panel} tabIndex={-1} className="h1 text-[2rem]">
                    {t.title}
                  </h2>
                  <dl className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-[9rem_1fr]">
                    <dt className="eyebrow pt-0.5">The assessor</dt>
                    <dd>{t.assessorDoes}</dd>
                    <dt className="eyebrow pt-0.5">You decide</dt>
                    <dd className="font-semibold">{t.youDecide}</dd>
                  </dl>
                  {checked && <p className="mt-3 border border-l-4 border-border border-l-fg bg-surface-2 p-3 text-sm">{t.rule}</p>}
                  <ResourceLinks context={`plus:${test}`} className="mt-3" />
  
                  <ol className="mt-4 border-t border-border">
                    {list.map((item) => (
                      <ItemRow key={item.key} item={item} judged={p.judgements[item.key]} checked={checked} onJudge={judge} onFocusAsset={() => setActiveAsset(item.assetId ?? null)} />
                    ))}
                  </ol>
  
                  <div className="mt-4 flex flex-wrap items-center gap-3" aria-live="polite">
                    {!checked ? (
                      <>
                        <button type="button" className="btn btn-primary" disabled={answered < list.length} onClick={check}>
                          Check my answers
                        </button>
                        <span className="mono text-xs uppercase text-muted">
                          {answered} of {list.length} judged
                        </span>
                      </>
                    ) : (
                      <>
                        <p className="flex flex-wrap items-center gap-2 font-semibold">
                          Test result: <Pill tone={results[test] === 'fail' ? 'bad' : 'ok'}>{results[test] === 'fail' ? 'Fail' : 'Pass'}</Pill>
                          <span className="font-normal text-muted">
                            You judged {list.filter((i) => p.judgements[i.key] === i.result).length} of {list.length} correctly.
                          </span>
                        </p>
                        {nextTest && (
                          <button type="button" className="btn btn-primary" onClick={() => go(nextTest)}>
                            Next test: {nextTest}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </section>
  
              {allChecked && (
                <section aria-labelledby="summary" className={`mt-4 border border-l-4 bg-surface p-4 ${failed.length ? 'border-l-bad-bar' : 'border-l-ok'}`}>
                  <h2 id="summary" className="h2">
                    {failed.length ? `${failed.length} of 5 tests failed` : 'All five tests passed'}
                  </h2>
                  <p className="mt-1">
                    {failed.length
                      ? `Failed: ${failed.map((f) => `${f} ${text.tests[f].title}`).join(', ')}. You can fix them and be retested.`
                      : 'In the simulation, Cyber Essentials Plus is awarded first time.'}
                  </p>
                  {hidden.length > 0 && (
                    <p className="mt-2 border-l-4 border-fg pl-2" data-testid="hidden-count">
                      Not tested today: {hidden.length} device{hidden.length === 1 ? '' : 's'} outside the sample still {hidden.length === 1 ? 'has' : 'have'} weaknesses. The assessor didn’t see{' '}
                      {hidden.length === 1 ? 'it' : 'them'}, but a retest sample or an attacker could.
                    </p>
                  )}
                  {!presenter && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {failed.length > 0 && (
                        <Link className="btn btn-primary" href="/plus/retest/">
                          Next: C3, fix and retest
                        </Link>
                      )}
                      <Link className="btn btn-primary" href="/plus/report/">
                        See the results report
                      </Link>
                      <Link className="btn" href="/action-sheet/?v=plus">
                        Open the Plus action sheet
                      </Link>
                    </div>
                  )}
                </section>
              )}
            </div>
          </div>
        </FullScreenRoot>
      )}
    </PlusMain>
  );
}

function ItemRow({
  item,
  judged,
  checked,
  onJudge,
  onFocusAsset,
}: {
  item: PlusItem;
  judged?: Result;
  checked: boolean;
  onJudge: (key: string, r: Result) => void;
  onFocusAsset: () => void;
}) {
  const right = judged === item.result;
  return (
    <li id={`plus-item-${item.key}`} className="scroll-mt-24 border-b border-border py-3" onFocusCapture={onFocusAsset} onMouseEnter={onFocusAsset}>
      <fieldset>
        <legend className="font-semibold">{item.label}</legend>
        <div className="mt-2">
          <PlusEvidence evidence={item.evidence} />
        </div>
        <div className="mt-2 inline-flex border border-border-strong">
          {(['pass', 'fail'] as const).map((r, i) => (
            <label
              key={r}
              className={`choice flex min-h-10 cursor-pointer items-center gap-2 px-3 text-sm font-semibold ${i ? 'border-l border-border-strong' : ''} ${judged === r ? 'bg-primary text-primary-fg' : 'bg-surface hover:bg-surface-2'} ${checked ? 'cursor-default' : ''}`}
            >
              <input type="radio" className="sr-only" name={`j-${item.key}`} checked={judged === r} disabled={checked} onChange={() => onJudge(item.key, r)} />
              {r === 'pass' ? 'Pass' : 'Fail'}
            </label>
          ))}
        </div>
      </fieldset>
      {checked && (
        <div className="mt-2 text-sm">
          <p className="flex flex-wrap items-center gap-2">
            <Pill tone={item.result === 'fail' ? 'bad' : 'ok'}>{item.result === 'fail' ? 'Fail' : 'Pass'}</Pill>
            <span className={right ? 'text-ok-strong' : 'text-bad'}>
              <span aria-hidden="true">{right ? '✓ ' : '▲ '}</span>
              {right ? 'You got this right.' : `You said ${judged === 'pass' ? 'pass' : 'fail'}.`}
            </span>
          </p>
          <p className="mt-1">{item.reason}</p>
        </div>
      )}
    </li>
  );
}
