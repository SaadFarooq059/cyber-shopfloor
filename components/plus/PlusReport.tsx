'use client';

/**
 * Module C results report (after assessment day, and after a retest): verdict, results per test, weaknesses found
 * (owner and date editable), weaknesses on devices nobody tested, what changed at the retest, and a prioritised plan.
 * Print to PDF (A4) or export .xlsx. Trainer mode: big type, sections revealed one at a time (R).
 */
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pill } from '@/components/ui/Pill';
import { plusResults, type PlusResults, type Severity } from '@/lib/plus/report';
import { download } from '@/lib/own/exportJson';
import { slugify } from '@/lib/engine/tokens';
import { usePlus } from './usePlus';
import { PlusMain } from './PlusMain';
import { FullScreenButton, FullScreenRoot } from '@/components/ui/FullScreen';

const SEV_TONE: Record<Severity, 'bad' | 'warn' | 'norm'> = { autoFail: 'bad', high: 'warn', medium: 'norm' };

export function PlusReport({ presenter = false }: { presenter?: boolean }) {
  const { company, text, p, fixes, started, allChecked, update, available } = usePlus();
  const results = useMemo(() => (started ? plusResults({ company, fixes, p, text }) : null), [started, company, fixes, p, text]);
  const [trainer, setTrainer] = useState(presenter);
  const [shown, setShown] = useState(1);
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState(false);
  const R = text.report;
  const big = trainer || presenter;

  const setEdit = (id: string, k: 'owner' | 'date', v: string) => update((x) => ({ ...x, reportEdits: { ...x.reportEdits, [id]: { ...x.reportEdits?.[id], [k]: v } } }));

  const sections = results ? sectionList(results, R) : [];
  const visible = big ? Math.min(shown, sections.length) : sections.length;
  const reveal = () => {
    if (visible >= sections.length) return;
    setShown(visible + 1);
    setSaid(`Showing: ${sections[visible]!.title}.`);
  };
  const revealRef = useRef(reveal);
  useEffect(() => {
    revealRef.current = reveal;
  });
  useEffect(() => {
    if (!big) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (/^(TEXTAREA|SELECT)$/.test(el.tagName) || (el.tagName === 'INPUT' && !/^(checkbox|radio|button)$/.test((el as HTMLInputElement).type)));
      if (e.ctrlKey || e.metaKey || e.altKey || typing) return;
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        revealRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [big]);

  const exportXlsx = async () => {
    if (!results) return;
    setBusy(true);
    try {
      const { plusResultsXlsx } = await import('@/lib/plus/exports');
      download(await plusResultsXlsx(results, { company: company.name, generatedAt: new Date().toISOString(), disclaimer: R.disclaimer, severity: R.severity }), `ce-plus-results-${slugify(company.name)}.xlsx`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PlusMain presenter={presenter}>
      <div className={big ? 'presenter' : ''} data-testid="plus-report">
        {!presenter && (
          <nav aria-label="Breadcrumb" className="no-print mono mb-3 text-xs uppercase">
            <Link className="link" href="/plus/">
              Module C
            </Link>{' '}
            / Results
          </nav>
        )}
        <PageHeader mark="C" eyebrow={`Module C · ${company.name}`} title={R.title}>
          <p className="text-fg">{R.intro}</p>
        </PageHeader>
        <p className="mt-4 border-2 border-fg bg-brand p-3 font-semibold text-brand-fg" data-testid="plus-disclaimer">
          {R.disclaimer}
        </p>

        {!available ? (
          <p className="mt-6">Module C isn’t available for this company model.</p>
        ) : !results || !allChecked ? (
          <p className="mt-6">
            Finish{' '}
            <Link className="link" href="/plus/assessment/">
              C2, assessment day
            </Link>{' '}
            (all five tests) to see the results.
          </p>
        ) : (
          <FullScreenRoot label={R.title} shortcut={presenter ? 'shift+f' : 'f'} bar={false} className="mt-4">
            {/* Full screen hides the page header: the disclaimer stays on top. */}
            <p className="fs-only mb-3 border-2 border-fg bg-brand p-2 font-semibold text-brand-fg">{R.disclaimer}</p>
            <div className="no-print flex flex-wrap items-center gap-3">
              <FullScreenButton />
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                Print or save as PDF (A4)
              </button>
              <button type="button" className="btn" onClick={exportXlsx} disabled={busy}>
                {busy ? 'Preparing…' : 'Download .xlsx'}
              </button>
              {!presenter && (
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-6 w-6 accent-[var(--primary)]"
                    checked={trainer}
                    onChange={(e) => {
                      setTrainer(e.target.checked);
                      setShown(1);
                    }}
                  />
                  <span className="font-semibold">Trainer mode</span>
                  <span className="text-sm text-muted">(big type, reveal section by section with R)</span>
                </label>
              )}
            </div>
            <p className="sr-only" role="status" aria-live="polite">
              {said}
            </p>
            {sections.map((s, i) => (
              <section key={s.id} aria-labelledby={`pr-${s.id}`} className={`mt-8 break-inside-avoid-page ${i < visible ? '' : 'hidden print:block'}`} data-testid={`report-${s.id}`}>
                <h2 id={`pr-${s.id}`} className="h2 flex items-baseline gap-3 border-b-2 border-fg pb-1">
                  <span className="mono text-base text-muted">{String(i + 1).padStart(2, '0')}</span>
                  {s.title}
                </h2>
                {s.render(results, setEdit)}
              </section>
            ))}
            {big && visible < sections.length && (
              <button type="button" className="no-print btn btn-primary btn-lg mt-6" onClick={reveal}>
                Reveal the next section (R): {sections[visible]!.title}
              </button>
            )}
            <p className="mt-8 border-t border-border pt-3 text-sm text-muted">
              {R.disclaimer} Sample code {results.code}.
            </p>
            {!presenter && (
              <div className="no-print mt-4 flex flex-wrap gap-2">
                {results.stage === 'assessment' && results.verdict === 'fail' && (
                  <Link className="btn btn-primary" href="/plus/retest/">
                    Next: C3, fix and retest
                  </Link>
                )}
                <Link className="btn" href="/action-sheet/?v=plus">
                  Plus action sheet
                </Link>
                <Link className="btn" href="/report/">
                  Readiness report
                </Link>
              </div>
            )}
          </FullScreenRoot>
        )}
      </div>
    </PlusMain>
  );
}

type SetEdit = (id: string, k: 'owner' | 'date', v: string) => void;
type Section = { id: string; title: string; render: (r: PlusResults, setEdit: SetEdit) => React.ReactNode };

function EditCell({ id, k, value, label, setEdit }: { id: string; k: 'owner' | 'date'; value: string; label: string; setEdit: SetEdit }) {
  return (
    <>
      <label className="sr-only" htmlFor={`${k}-${id}`}>
        {label}
      </label>
      <input id={`${k}-${id}`} className="field min-w-32" type={k === 'date' ? 'date' : 'text'} value={value} placeholder={k === 'owner' ? 'Job title' : undefined} onChange={(e) => setEdit(id, k, e.target.value)} />
    </>
  );
}

function sectionList(r: PlusResults, R: { hiddenIntro: string; planIntro: string }): Section[] {
  const list: Section[] = [
    {
      id: 'verdict',
      title: 'Overall verdict',
      render: (x) => (
        <div className={`mt-3 border-l-8 bg-surface p-4 ${x.verdict === 'pass' ? 'border-ok' : 'border-bad-bar'}`}>
          <p className="flex flex-wrap items-center gap-3">
            <Pill tone={x.verdict === 'pass' ? 'ok' : 'bad'} large>
              {x.verdict === 'pass' ? 'Likely pass' : 'Likely fail'}
            </Pill>
            <span className="mono text-sm uppercase text-muted">
              {x.stage === 'retest' ? 'After the retest' : 'Assessment day'} · sample code {x.code}
            </span>
          </p>
          <p className="mt-2 text-lg" data-testid="report-reason">
            {x.reason}
          </p>
          {x.certificateLost && (
            <p className="mt-2 inline-flex items-center gap-2 border-2 border-fg bg-[var(--bad)] px-3 py-1 font-bold text-[var(--bad-on)]">
              <span aria-hidden="true">▲</span>Cyber Essentials certificate also lost
            </p>
          )}
        </div>
      ),
    },
    {
      id: 'tests',
      title: 'Results per test',
      render: (x) => (
        <div className="relative mt-3 overflow-x-auto">
          <table className="table">
            <caption className="sr-only">Results per test</caption>
            <thead>
              <tr>
                <th scope="col">Test</th>
                <th scope="col">Result</th>
                <th scope="col">Devices tested</th>
                <th scope="col">What failed</th>
              </tr>
            </thead>
            <tbody>
              {x.tests.map((t) => (
                <tr key={t.id}>
                  <td className="align-top">
                    <span className="mono font-semibold">{t.id}</span> {t.title}
                    {t.atRetest && <span className="mono block text-xs uppercase text-muted">at the retest</span>}
                  </td>
                  <td className="align-top">
                    <Pill tone={t.result === 'pass' ? 'ok' : 'bad'}>{t.result === 'pass' ? 'Pass' : 'Fail'}</Pill>
                  </td>
                  <td className="align-top text-sm">{t.tested.join(' · ') || '—'}</td>
                  <td className="align-top text-sm">{t.failed.length ? t.failed.map((f) => `${f.device}: ${f.problem}`).join('; ') : 'Nothing'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'weaknesses',
      title: 'Weaknesses found',
      render: (x, setEdit) =>
        x.weaknesses.length === 0 ? (
          <p className="mt-3">None on the devices that were tested.</p>
        ) : (
          <div className="relative mt-3 overflow-x-auto">
            <table className="table" data-testid="weakness-table">
              <caption className="sr-only">Weaknesses found</caption>
              <thead>
                <tr>
                  <th scope="col">Device</th>
                  <th scope="col">Zone</th>
                  <th scope="col">Control</th>
                  <th scope="col">What’s wrong</th>
                  <th scope="col">Severity</th>
                  <th scope="col">Found by</th>
                  <th scope="col">Recommended fix</th>
                  <th scope="col">Owner</th>
                  <th scope="col">Target date</th>
                </tr>
              </thead>
              <tbody>
                {x.weaknesses.map((w) => (
                  <tr key={w.id}>
                    <td className="align-top font-semibold">
                      {w.device}
                      {w.status && <span className={`mono block text-xs uppercase ${w.status === 'fixed' ? 'text-ok-strong' : 'text-bad'}`}>{w.status === 'fixed' ? '✓ fixed at retest' : '▲ still failing'}</span>}
                    </td>
                    <td className="align-top text-sm">{w.zone}</td>
                    <td className="align-top text-sm">{w.section}</td>
                    <td className="align-top text-sm">{w.problem}</td>
                    <td className="align-top">
                      <Pill tone={SEV_TONE[w.severity]}>{w.severity === 'autoFail' ? 'Automatic fail' : w.severity === 'high' ? 'High' : 'Medium'}</Pill>
                    </td>
                    <td className="align-top text-sm">
                      <span className="mono">{w.test}</span> {w.testTitle}
                    </td>
                    <td className="align-top text-sm">{w.fix}</td>
                    <td className="align-top">
                      <EditCell id={w.id} k="owner" value={w.owner} label={`Owner for ${w.device}: ${w.testTitle}`} setEdit={setEdit} />
                    </td>
                    <td className="align-top">
                      <EditCell id={w.id} k="date" value={w.date} label={`Target date for ${w.device}: ${w.testTitle}`} setEdit={setEdit} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ),
    },
    {
      id: 'hidden',
      title: 'Hidden weaknesses: not tested today',
      render: (x) => (
        <div className="mt-3">
          <p className="border-l-4 border-fg pl-3">{R.hiddenIntro}</p>
          {x.hidden.length === 0 ? (
            <p className="mt-2">None: every device with a problem was tested.</p>
          ) : (
            <ul className="mt-3 grid gap-2" data-testid="hidden-list">
              {x.hidden.map((h) => (
                <li key={h.id} className="border border-dashed border-fg bg-surface p-3">
                  <p className="font-semibold">
                    {h.device} <span className="text-sm font-normal text-muted">· {h.zone} · {h.group}</span>
                  </p>
                  <ul className="mt-1 list-disc pl-5 text-sm">
                    {h.problems.map((pr) => (
                      <li key={pr.test}>
                        {pr.section}: {pr.problem} ({pr.severity === 'autoFail' ? 'automatic fail' : pr.severity})
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>
      ),
    },
  ];
  if (r.retest)
    list.push({
      id: 'retest',
      title: 'Retest summary: what changed',
      render: (x) => (
        <div className="mt-3">
          <p className="text-sm">
            Checked again (failed before): {x.retest!.checkedAgain.join(' · ') || 'only the external scan'}. New random sample: {x.retest!.newDevices.join(' · ')}.
          </p>
          <div className="relative mt-3 overflow-x-auto">
            <table className="table">
              <caption className="sr-only">Retest summary</caption>
              <thead>
                <tr>
                  <th scope="col">Test</th>
                  <th scope="col">Fix chosen</th>
                  <th scope="col">What it changed</th>
                  <th scope="col">Retest</th>
                </tr>
              </thead>
              <tbody>
                {x.retest!.rows.map((row) => (
                  <tr key={row.test}>
                    <td className="align-top">
                      <span className="mono font-semibold">{row.test}</span> {row.title}
                      <span className="block text-xs text-muted">Fail before</span>
                    </td>
                    <td className="align-top text-sm">{row.fix}</td>
                    <td className="align-top text-sm">{row.scope}</td>
                    <td className="align-top text-sm">
                      <Pill tone={row.result === 'pass' ? 'ok' : 'bad'}>{row.result === 'pass' ? 'Pass' : 'Fail'}</Pill>
                      <span className="mt-1 block">{row.explanation}</span>
                      {row.missed.length > 0 && <span className="mt-1 block">Not checked, still unfixed: {row.missed.join(' · ')}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ),
    });
  list.push({
    id: 'plan',
    title: 'Action plan',
    render: (x, setEdit) => (
      <div className="mt-3">
        <p>{R.planIntro}</p>
        {x.plan.length === 0 ? (
          <p className="mt-2 font-semibold">Nothing to fix: keep it this way, and recheck before the real assessment.</p>
        ) : (
          <ol className="mt-3 grid gap-3" data-testid="plan-list">
            {x.plan.map((a, i) => (
              <li key={a.id} className="break-inside-avoid border-2 border-fg bg-surface p-3">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="mono inline-flex h-7 items-center bg-brand px-2 font-bold text-brand-fg">{String(i + 1).padStart(2, '0')}</span>
                  <Pill tone={SEV_TONE[a.severity]}>{a.severity === 'autoFail' ? 'Automatic fail' : a.severity === 'high' ? 'High' : 'Medium'}</Pill>
                  <span className="font-semibold">{a.action}</span>
                </p>
                <p className="mt-1 text-sm">{a.why}</p>
                <p className="mt-1 text-sm text-muted">
                  Devices: {[...a.devices, ...a.hiddenDevices.map((d) => `${d} (not tested)`)].join(' · ')}
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <label className="block text-sm font-semibold">
                    Owner
                    <input className="field mt-1" value={a.owner} placeholder="Job title" onChange={(e) => setEdit(a.id, 'owner', e.target.value)} />
                  </label>
                  <label className="block text-sm font-semibold">
                    Target date
                    <input className="field mt-1" type="date" value={a.date} onChange={(e) => setEdit(a.id, 'date', e.target.value)} />
                  </label>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    ),
  });
  return list;
}
