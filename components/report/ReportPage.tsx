'use client';

/**
 * Readiness report for the selected company (SPEC §19.2). Prints on A4 (browser print → PDF); exports .xlsx (one
 * sheet per section) and JSON, built only when clicked. Owner, target date and "done" in the action plan are
 * editable and saved on this device.
 */
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useMemo, useState } from 'react';
import { isOwnCompany, useCompany, useCompanyProgress, useCompanyReady, useContent, useDanzellContent, useOwnContent } from '@/components/providers/ContentProvider';
import { Disclaimer } from '@/components/ui/Disclaimer';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pill } from '@/components/ui/Pill';
import { useProgress } from '@/lib/store/progress';
import { buildReport, DANZELL_STATUS, FINDING_STATUS, type Report, type FindingStatus } from '@/lib/report/build';
import { download, fileSafe } from '@/lib/own/exportJson';
import type { DanzellStatus } from '@/lib/engine/progress';
import { ResourceLinks } from '@/components/resources/ResourceLinks';
import { assetStatuses } from '@/lib/engine/progress';

// Factory snapshot for the report: the isometric still (SVG, prints cleanly, no 3D needed). Loaded with the report.
const IsoFactory = dynamic(() => import('@/components/factory/IsoFactory').then((m) => m.IsoFactory), { ssr: false });

const FIND_TONE: Record<FindingStatus, 'ok' | 'warn' | 'bad'> = { fixed: 'ok', partly: 'warn', ineffective: 'bad', open: 'bad' };
const SECTION_TONE: Record<DanzellStatus, 'ok' | 'warn' | 'bad' | 'norm'> = { ready: 'ok', check: 'warn', gap: 'bad', notAssessed: 'norm' };

export function ReportPage() {
  const company = useCompany();
  const progress = useCompanyProgress();
  const { scenarios, essentials, plus, site } = useContent();
  const own = useOwnContent();
  const danzell = useDanzellContent();
  const hydrated = useCompanyReady();
  const update = useProgress((s) => s.updateReport);
  const mine = isOwnCompany(company);
  const report = useMemo(
    () => buildReport({ company, progress, scenarios, essentials, plus, danzell, own }),
    // The date only changes the "generated" stamp; rebuild when the data does.
    [company, progress, scenarios, essentials, plus, danzell, own],
  );
  const statuses = useMemo(() => assetStatuses(company, scenarios, progress), [company, scenarios, progress]);
  const date = new Date(report.generatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const storage = mine ? own.privacyNote : 'Fictional company model. Your progress is stored on this device only.';
  const notes = { disclaimer: mine ? site.disclaimer.ownCompanyText : site.disclaimer.text, storage, notCertification: own.notCertification };

  return (
    <main id="main" className="report mx-auto max-w-[90rem] px-4 py-8">
      <PageHeader mark="R" eyebrow={`Readiness report · generated ${date}`} title={hydrated ? `Readiness report: ${company.name}` : 'Readiness report'}>
        <p className="text-fg">{storage}</p>
        <p className="mt-2">{own.notCertification}</p>
        {!mine && (
          <p className="no-print mt-2">
            This is a fictional model. <Link className="link" href="/my-company/">Build your own company</Link> for a report about your business.
          </p>
        )}
      </PageHeader>
      <Disclaimer className="mt-6" />
      <Toolbar report={report} notes={notes} />
      {!hydrated ? (
        <p role="status" className="mt-6">
          Loading your progress…
        </p>
      ) : (
        <>
          <Summary
            r={report}
            still={
              <figure className="report-block mt-4 border border-border bg-[#f5f6f7] p-2" data-testid="report-factory">
                <IsoFactory company={company} statuses={statuses} theme="light" className="mx-auto block h-72 w-full max-w-3xl" />
                <figcaption className="mt-1 text-sm text-[#4d4d4d]">
                  Factory snapshot: {company.name}, with each device’s status from your scenario results (▲ compromised, ◆ at risk, ✓ protected).
                </figcaption>
              </figure>
            }
          />
          <Scope r={report} />
          <Findings r={report} />
          <Danzell r={report} />
          <Plus r={report} />
          <Awareness r={report} />
          <Plan r={report} onEdit={(key, e) => update(company.id, (x) => ({ ...x, plan: { ...x.plan, [key]: { ...x.plan[key], ...e } } }))} />
        </>
      )}
      <footer className="mt-8 border-t border-border-strong pt-3 text-sm text-muted">
        <p>
          Generated {date} · {storage}
        </p>
        <p className="mt-1">{notes.disclaimer}</p>
      </footer>
    </main>
  );
}

function Toolbar({ report, notes }: { report: Report; notes: { disclaimer: string; storage: string; notCertification: string } }) {
  const [busy, setBusy] = useState(false);
  const name = `readiness-report-${fileSafe(report.company.name)}-${report.generatedAt.slice(0, 10)}`;
  return (
    <div className="no-print mt-6 flex flex-wrap gap-2" role="group" aria-label="Print and export">
      <button type="button" className="btn btn-primary" onClick={() => window.print()}>
        Print or save as PDF
      </button>
      <button
        type="button"
        className="btn"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const { reportXlsx } = await import('@/lib/report/exports');
            download(await reportXlsx(report, notes), `${name}.xlsx`);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? 'Preparing…' : 'Download spreadsheet (.xlsx)'}
      </button>
      <button
        type="button"
        className="btn"
        onClick={async () => {
          const { reportJson } = await import('@/lib/report/exports');
          download(new Blob([reportJson(report, notes)], { type: 'application/json' }), `${name}.json`);
        }}
      >
        Download JSON
      </button>
    </div>
  );
}

function Section({ n, id, title, resources, children }: { n: string; id: string; title: string; resources?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="report-section mt-8 grid gap-4 border-b border-border pb-8 md:grid-cols-[minmax(5rem,9rem)_1fr] md:gap-x-6">
      <span className="secnum" aria-hidden="true">
        {n}
      </span>
      <div className="min-w-0">
        <h2 id={id} className="h2">
          {title}
        </h2>
        {children}
        {resources && <ResourceLinks context={resources} className="no-print mt-4" />}
      </div>
    </section>
  );
}

function Table({ caption, head, rows }: { caption: string; head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="report-table w-full border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="border-b border-border-strong px-2 py-1.5 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-border align-top">
              {r.map((c, j) => (
                <td key={j} className="px-2 py-1.5">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Summary({ r, still }: { r: Report; still?: React.ReactNode }) {
  const c = r.company;
  const items: [string, string | number][] = [
    ['What you make', c.description],
    ['Location', c.location],
    ['Staff', c.headcount],
    ['Areas', c.areas],
    ['Devices and services', c.devices],
    ['People', c.people],
    ['Suppliers', c.suppliers],
    ['Board level', c.boardLevel.join(', ') || 'Nobody marked'],
  ];
  return (
    <Section n="01" id="r-summary" title="Company summary">
      <dl className="mt-3 grid gap-x-8 sm:grid-cols-2">
        {items.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-b border-border py-1.5">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      {still}
    </Section>
  );
}

function Scope({ r }: { r: Report }) {
  return (
    <Section n="02" id="r-scope" title="Scope" resources="report:scope">
      <p className="mt-1 text-muted">
        Your decisions come from Module B (<Link className="link no-print" href="/essentials/scope/">B1 scope</Link>
        <span className="print-only inline">B1 scope</span>). Where operational technology is involved, &ldquo;check / seek advice&rdquo; is often the right answer.
      </p>
      <Table caption="Scope decisions" head={['Device or service', 'Area', 'Type', 'Your decision', 'Suggested']} rows={r.scope.map((s) => [s.asset, s.area, s.type, s.decision, s.suggested])} />
    </Section>
  );
}

function Findings({ r }: { r: Report }) {
  return (
    <Section n="03" id="r-findings" title="Findings by control" resources="report:findings">
      <div className="mt-3 grid gap-5">
        {r.controls.map((c) => (
          <div key={c.control} className="report-block">
            <h3 className="h3 flex flex-wrap items-baseline gap-x-3">
              {c.label}
              <span className="mono text-sm font-normal text-muted">{c.percent === null ? 'no findings' : `${c.percent}% ready`}</span>
            </h3>
            {c.findings.length === 0 ? (
              <p className="text-sm text-muted">No findings recorded for this control.</p>
            ) : (
              <Table
                caption={`${c.label} findings`}
                head={['Device or service', 'Finding', 'Severity', 'Status']}
                rows={c.findings.map((f) => [
                  f.asset,
                  <span key="t">
                    {f.title}
                    {f.autoFail && <span className="badge badge-warn ml-2">Automatic fail</span>}
                    {f.fix && <span className="block text-muted">Fix chosen: {f.fix}</span>}
                  </span>,
                  f.severity,
                  <Pill key="s" tone={FIND_TONE[f.status]}>
                    {FINDING_STATUS[f.status]}
                  </Pill>,
                ])}
              />
            )}
          </div>
        ))}
      </div>
    </Section>
  );
}

function Danzell({ r }: { r: Report }) {
  return (
    <Section n="04" id="r-danzell" title="Danzell readiness by section" resources="report:danzell">
      <p className="mt-1 text-muted">
        The official Cyber Essentials question set from 27 April 2026. For question-by-question notes, use the{' '}
        <Link className="link no-print" href="/danzell/">
          Danzell readiness page
        </Link>
        <span className="print-only inline">Danzell readiness page</span>.
      </p>
      <Table
        caption="Danzell readiness by section"
        head={['Section', 'Status', 'Why', 'Evidence to gather']}
        rows={r.danzell.map((s) => [
          s.title,
          <Pill key="p" tone={SECTION_TONE[s.status]}>
            {DANZELL_STATUS[s.status]}
          </Pill>,
          <ul key="w" className="list-disc pl-4">
            {s.reasons.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>,
          s.evidence,
        ])}
      />
      <DanzellSheet r={r} />
    </Section>
  );
}

/** The built-in readiness sheet: counts, then the must-meet and automatic-fail checks and every gap, with owners. */
function DanzellSheet({ r }: { r: Report }) {
  const n = (st: string) => r.danzellSheet.filter((c) => c.status === st).length;
  const shown = r.danzellSheet.filter((c) => c.flag || c.status === 'gap');
  return (
    <>
      <h3 className="h3 mt-6">Danzell readiness sheet</h3>
      <p className="mt-1 text-muted" data-testid="report-danzell-sheet">
        {r.danzellSheet.length} checks: {n('ready')} ready, {n('gap')} {n('gap') === 1 ? 'gap' : 'gaps'}, {n('check')} needing checking. The must-meet and automatic-fail
        checks, and every gap:
      </p>
      <Table
        caption="Danzell readiness sheet: must-meet and automatic-fail checks, and gaps"
        head={['Section', 'Check', 'Status', 'Owner', 'Target date']}
        rows={shown.map((c) => [
          c.section,
          <span key="c">
            {c.flag && <span className="badge badge-warn mr-1 h-auto whitespace-normal">{c.flag}</span>}
            {c.check}
          </span>,
          <Pill key="p" tone={SECTION_TONE[c.status]}>
            {DANZELL_STATUS[c.status]}
          </Pill>,
          c.owner || '—',
          c.date || '—',
        ])}
      />
    </>
  );
}

function Plus({ r }: { r: Report }) {
  return (
    <Section n="05" id="r-plus" title="Cyber Essentials Plus risks" resources="report:plus">
      {!r.plus.available ? (
        <p className="mt-1 text-muted">Not available: add at least one in-scope computer, laptop, phone or tablet.</p>
      ) : (
        <>
          <p className="mt-1 text-muted">Which of the five tests would likely fail today, based on your gaps and the fixes chosen in Module B.</p>
          <Table
            caption="Cyber Essentials Plus tests"
            head={['Test', 'What is tested', 'Likely result', 'Why']}
            rows={r.plus.tests.map((t) => [
              <span key="i" className="mono">
                {t.id}
              </span>,
              t.title,
              <Pill key="l" tone={t.likely === 'fail' ? 'bad' : 'ok'}>
                {t.likely === 'fail' ? 'Would fail' : 'Would pass'}
              </Pill>,
              <ul key="w" className="list-disc pl-4">
                {t.reasons.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>,
            ])}
          />
          <h3 className="h3 mt-6">Practice assessment results</h3>
          {!r.plus.results ? (
            <p className="mt-1 text-muted">
              Not run yet. Play{' '}
              <Link className="link no-print" href="/plus/assessment/">
                Module C, assessment day
              </Link>
              <span className="print-only inline">Module C, assessment day,</span> to add the sample-based results.
            </p>
          ) : (
            <div className="mt-2" data-testid="report-plus-results">
              <p className="flex flex-wrap items-center gap-2">
                <Pill tone={r.plus.results.verdict === 'pass' ? 'ok' : 'bad'}>{r.plus.results.verdict === 'pass' ? 'Likely pass' : 'Likely fail'}</Pill>
                <span>{r.plus.results.reason}</span>
                <span className="mono text-xs uppercase text-muted">
                  {r.plus.results.stage === 'retest' ? 'after the retest' : 'assessment day'} · sample code {r.plus.results.code}
                </span>
              </p>
              <Table
                caption="Weaknesses found in the practice assessment"
                head={['Device', 'Control', 'What’s wrong', 'Severity', 'Owner', 'Target date']}
                rows={r.plus.results.weaknesses.map((w) => [w.device, w.section, w.problem, w.severity === 'autoFail' ? 'Automatic fail' : w.severity === 'high' ? 'High' : 'Medium', w.owner || '—', w.date])}
              />
              <p className="mt-2 text-sm">
                Not tested, still a risk: {r.plus.results.hidden.length ? r.plus.results.hidden.map((h) => h.device).join(' · ') : 'none'}.{' '}
                <Link className="link no-print" href="/plus/report/">
                  Full results report
                </Link>
              </p>
            </div>
          )}
        </>
      )}
    </Section>
  );
}

function Awareness({ r }: { r: Report }) {
  return (
    <Section n="06" id="r-awareness" title="Awareness results" resources="report:awareness">
      {r.awareness.length === 0 ? (
        <p className="mt-1 text-muted">
          No scenarios played yet for this company. <Link className="link no-print" href="/awareness/">Play Module A</Link>
        </p>
      ) : (
        <Table caption="Awareness scenarios played" head={['Scenario', 'Outcome', 'Red flags spotted', 'Completed']} rows={r.awareness.map((a) => [`${a.id} · ${a.title}`, a.outcome, a.flags, a.completed])} />
      )}
    </Section>
  );
}

function Plan({ r, onEdit }: { r: Report; onEdit: (key: string, e: { owner?: string; date?: string; done?: boolean }) => void }) {
  return (
    <Section n="07" id="r-plan" title="Action plan" resources="report:plan">
      <p className="mt-1 text-muted">Automatic-fail topics first, then by risk. Owners default to whoever looks after the device; change them and the dates as you need. Saved on this device.</p>
      {r.plan.length === 0 ? (
        <p className="mt-3 font-semibold">Nothing outstanding: every finding has a best fix chosen.</p>
      ) : (
        <ol className="mt-3 grid gap-2">
          {r.plan.map((p) => (
            <li key={p.key} className={`report-block grid gap-2 border border-l-4 border-border bg-surface p-3 lg:grid-cols-[2.5rem_1fr_13rem_10rem_auto] lg:items-center ${p.autoFail ? 'border-l-bad-bar' : 'border-l-warn'}`} data-testid="plan-row">
              <span className="mono text-lg font-bold" aria-hidden="true">
                {String(p.priority).padStart(2, '0')}
              </span>
              <div className="min-w-0">
                <p className={`font-semibold ${p.done ? 'line-through' : ''}`}>
                  <span className="sr-only">Priority {p.priority}: </span>
                  {p.action}
                </p>
                <p className="text-sm text-muted">
                  {p.asset} · {p.control} · {p.why}
                </p>
              </div>
              <PlanInput label={`Owner for priority ${p.priority}`} short="Owner" value={p.owner} onChange={(v) => onEdit(p.key, { owner: v })} />
              <PlanInput label={`Target date for priority ${p.priority}`} short="Target date" type="date" value={p.date} onChange={(v) => onEdit(p.key, { date: v })} />
              <label className="choice flex min-h-11 items-center gap-2">
                <input type="checkbox" className="h-5 w-5 accent-[var(--primary)]" checked={p.done} onChange={(e) => onEdit(p.key, { done: e.target.checked })} />
                <span>
                  Done<span className="sr-only"> (priority {p.priority})</span>
                </span>
              </label>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}

function PlanInput({ label, short, value, onChange, type = 'text' }: { label: string; short: string; value: string; onChange: (v: string) => void; type?: 'text' | 'date' }) {
  return (
    <div>
      <label className="eyebrow block">
        <span aria-hidden="true">{short}</span>
        <span className="sr-only">{label}</span>
        <input type={type} className="field no-print mt-1 font-sans text-base normal-case tracking-normal text-fg" value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
      <span className="print-only">{value || '—'}</span>
    </div>
  );
}
