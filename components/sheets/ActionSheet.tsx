'use client';

import { usePlayableGames } from '@/components/games/usePlayableGames';
import { gameMissCounts } from '@/lib/games/engine';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useId, useMemo } from 'react';
import { useCompany, useCompanyProgress, useContent } from '@/components/providers/ContentProvider';
import { Disclaimer, OfficialResources } from '@/components/ui/Disclaimer';
import { RefChip } from '@/components/ui/RefChip';
import { ReadinessBars } from '@/components/essentials/ReadinessBars';
import {
  awarenessSummaries,
  prefillAwarenessSheet,
  prefillEssentialsSheet,
  type AwarenessSheet,
  type EssentialsSheet,
} from '@/lib/engine/progress';
import { useProgress } from '@/lib/store/progress';
import { BrandMark } from '@/components/ui/BrandMark';
import { usePlus } from '@/components/plus/usePlus';
import { isoDatePlusDays } from '@/lib/engine/progress';
import type { PlusSheet, PlusTestId } from '@/lib/engine/plus';

type Variant = 'awareness' | 'essentials' | 'plus';

/** Printable action sheet (SPEC §4 /action-sheet): Module A (AW-06), Module B readiness (CE-05) or Module C Plus (CEP-07). */
export function ActionSheet() {
  const params = useSearchParams();
  const router = useRouter();
  const v = params?.get('v');
  const variant: Variant = v === 'essentials' || v === 'plus' ? v : 'awareness';
  const hydrated = useProgress((s) => s.hydrated);

  return (
    <main id="main" className="mx-auto min-h-[130vh] max-w-4xl px-4 py-8">
      <div role="group" aria-label="Which action sheet" className="no-print mb-6 inline-flex flex-wrap border border-border-strong bg-surface">
        {(['awareness', 'essentials', 'plus'] as const).map((v, i) => (
          <button
            key={v}
            type="button"
            className={`min-h-10 px-3 text-sm font-semibold ${i ? 'border-l border-border-strong' : ''} ${variant === v ? 'bg-primary text-primary-fg' : 'hover:bg-surface-2'}`}
            aria-pressed={variant === v}
            onClick={() => router.replace(v === 'awareness' ? '/action-sheet/' : `/action-sheet/?v=${v}`)}
          >
            {v === 'awareness' ? 'A · Awareness action sheet' : v === 'essentials' ? 'B · Readiness sheet' : 'C · Plus action sheet'}
          </button>
        ))}
      </div>
      {/* Pre-filled values depend on saved progress and today's date, so wait until progress is loaded. */}
      {!hydrated ? <p>Loading your answers…</p> : variant === 'awareness' ? <AwarenessSheetView /> : variant === 'essentials' ? <EssentialsSheetView /> : <PlusSheetView />}
    </main>
  );
}

function SheetHeader({ title, eyebrow }: { title: string; eyebrow: string }) {
  const company = useCompany();
  const learnerName = useProgress((s) => s.learnerName);
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <header className="-mx-5 -mt-5 mb-5 flex flex-wrap items-center gap-4 border-b-2 border-fg bg-surface-2 px-5 py-4 sm:-mx-8 sm:-mt-8 sm:px-8">
      <BrandMark className="h-10 w-10 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="h1 text-[2rem]">{title}</h1>
      </div>
      <dl className="mono grid grid-cols-[auto_1fr] gap-x-3 text-xs uppercase">
        <dt className="text-muted">Company</dt>
        <dd className="font-semibold">{company.name} (fictional)</dd>
        {learnerName && (
          <>
            <dt className="text-muted">Name</dt>
            <dd className="font-semibold">{learnerName}</dd>
          </>
        )}
        <dt className="text-muted">Date</dt>
        <dd className="font-semibold">{today}</dd>
      </dl>
    </header>
  );
}

function Field({ n, label, hint, value, onChange, refId, multiline = true, type = 'text' }: {
  n?: number;
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  refId?: string;
  multiline?: boolean;
  type?: 'text' | 'date';
}) {
  const id = useId();
  return (
    <div className="break-inside-avoid">
      <label htmlFor={id} className="flex flex-wrap items-center gap-2 font-semibold">
        {n !== undefined && (
          <span className="mono inline-flex h-6 w-7 items-center justify-center bg-primary text-xs font-bold text-primary-fg" aria-hidden="true">
            {String(n).padStart(2, '0')}
          </span>
        )}
        {label} {refId && <RefChip id={refId} compact />}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="no-print mt-0.5 text-sm text-muted">
          {hint}
        </p>
      )}
      {multiline ? (
        <textarea id={id} className="field no-print mt-2 min-h-24 resize-y leading-relaxed" value={value} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} type={type} className="field no-print mt-2" value={value} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(e) => onChange(e.target.value)} />
      )}
      {/* Textareas print badly: print the text itself. */}
      <p className="print-only mt-1 min-h-8 whitespace-pre-wrap border-b border-black pb-1">{value || '\u00a0'}</p>
    </div>
  );
}

function PrintBar({ onReset }: { onReset: () => void }) {
  return (
    <div className="no-print mt-6 flex flex-wrap gap-2">
      <button type="button" className="btn btn-primary" onClick={() => window.print()}>
        Print or save as PDF
      </button>
      <button type="button" className="btn" onClick={onReset}>
        Put the suggested wording back
      </button>
    </div>
  );
}

function AwarenessSheetView() {
  const company = useCompany();
  const progress = useCompanyProgress();
  const { scenarios, actionSheets } = useContent();
  const save = useProgress((s) => s.setAwarenessSheet);
  const summaries = useMemo(() => awarenessSummaries(company, scenarios, progress), [company, scenarios, progress]);
  const games = usePlayableGames();
  // Awareness sections only (the action sheet's suggestions are by awareness section).
  const misses = useMemo(() => new Map([...gameMissCounts(games, progress.games)].filter(([ref]) => ref.startsWith('AW-'))), [games, progress.games]);
  const suggested = useMemo(() => prefillAwarenessSheet(summaries, actionSheets.awareness, misses), [summaries, actionSheets, misses]);
  const played = games.filter((g) => progress.games?.[g.id]);
  const sheet: AwarenessSheet = progress.sheets.awareness ?? suggested;
  const set = (k: keyof AwarenessSheet) => (v: string) => save(company.id, { ...sheet, [k]: v });
  const text = actionSheets.awareness;

  return (
    <article className="border border-border-strong bg-surface p-5 sm:p-8">
      <SheetHeader title={text.title} eyebrow="Module A · Cyber Security Awareness" />
      <p className="text-muted">
        {text.intro} <RefChip id="AW-06" />
      </p>
      <p className="mt-2 text-sm">
        Incidents played: {summaries.length ? summaries.map((s) => `${s.scenario.id}`).join(', ') : 'none yet'}. Games played:{' '}
        {played.length ? played.map((g) => `${g.title} (${progress.games![g.id]!.score}/${progress.games![g.id]!.total})`).join(', ') : 'none yet'}.{' '}
        <Link className="link no-print" href="/awareness/">
          Play the incidents
        </Link>
      </p>
      <div className="mt-6 grid gap-6">
        <Field n={1} label="One behaviour I will change" value={sheet.behaviour} onChange={set('behaviour')} />
        <Field n={2} label="One process I will check" value={sheet.process} onChange={set('process')} />
        <Field n={3} label="One question I will ask" value={sheet.question} onChange={set('question')} />
        <Field n={4} label="My reporting route" hint={text.reportingRouteHint} value={sheet.reportingRoute} onChange={set('reportingRoute')} refId="AW-05" />
      </div>
      <PrintBar onReset={() => save(company.id, suggested)} />
      <Disclaimer className="mt-6" />
    </article>
  );
}

function EssentialsSheetView() {
  const company = useCompany();
  const progress = useCompanyProgress();
  const { actionSheets } = useContent();
  const save = useProgress((s) => s.setEssentialsSheet);
  const suggested = useMemo(() => prefillEssentialsSheet(company, progress, actionSheets.essentials), [company, progress, actionSheets]);
  const sheet: EssentialsSheet = progress.sheets.essentials ?? suggested;
  const set = (k: keyof EssentialsSheet) => (v: string) => save(company.id, { ...sheet, [k]: v });
  const text = actionSheets.essentials;

  return (
    <article className="border border-border-strong bg-surface p-5 sm:p-8">
      <SheetHeader title={text.title} eyebrow="Module B · Cyber Essentials Readiness" />
      <p className="text-muted">
        {text.intro} <RefChip id="CE-05" />
      </p>
      <div className="mt-6 grid gap-6">
        <Field n={1} label="One confirmed fact" value={sheet.confirmedFact} onChange={set('confirmedFact')} />
        <Field n={2} label="One gap or uncertainty" value={sheet.gap} onChange={set('gap')} />
        <Field n={3} label="One question to ask" value={sheet.question} onChange={set('question')} />
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Action owner" value={sheet.owner} onChange={set('owner')} multiline={false} />
          <Field label="Target date" value={sheet.targetDate} onChange={set('targetDate')} multiline={false} type="date" />
        </div>
      </div>

      <section aria-labelledby="results" className="mt-8 border border-border bg-surface-2 p-4">
        <h2 id="results" className="h2">
          Readiness from this exercise
        </h2>
        <p className="text-sm text-muted">From the B2 walkthrough with a fictional company. Not an assessment result.</p>
        <ReadinessBars className="mt-3" />
      </section>

      <section aria-labelledby="resources" className="mt-6">
        <h2 id="resources" className="h2">
          Official sources <RefChip id="CE-06" compact />
        </h2>
        <OfficialResources className="mt-2" />
      </section>

      <PrintBar onReset={() => save(company.id, suggested)} />
      <Disclaimer className="mt-6" />
    </article>
  );
}

function PlusSheetView() {
  const { company, text, p, failed, items, options, started, allChecked, update, hidden } = usePlus();
  const today = isoDatePlusDays(text.sheet.targetDays);
  // Suggested wording: the fix that works everywhere for each failed test.
  const suggested: PlusSheet = {
    rows: Object.fromEntries(
      failed.map((t) => {
        const chosen = options[t].find((o) => o.id === p.retest[t]);
        const best = options[t].find((o) => o.verdict === 'best');
        return [t, { action: (chosen?.verdict === 'best' ? chosen : best)?.label ?? '', owner: '', date: today }];
      }),
    ),
    note: text.sheet.noteSuggestion,
  };
  const sheet: PlusSheet = p.sheet ?? suggested;
  const row = (t: PlusTestId) => sheet.rows[t] ?? suggested.rows[t] ?? { action: '', owner: '', date: today };
  const save = (next: PlusSheet) => update((x) => ({ ...x, sheet: next }));
  const setRow = (t: PlusTestId, k: 'action' | 'owner' | 'date') => (v: string) => save({ ...sheet, rows: { ...sheet.rows, [t]: { ...row(t), [k]: v } } });

  return (
    <article className="border border-border-strong bg-surface p-5 sm:p-8">
      <SheetHeader title={text.sheet.title} eyebrow="Module C · Cyber Essentials Plus" />
      <p className="text-muted">
        {text.sheet.intro} <RefChip id="CEP-07" />
      </p>
      {!started || !allChecked ? (
        <p className="mt-4">
          Finish{' '}
          <Link className="link no-print" href="/plus/assessment/">
            C2, assessment day
          </Link>
          <span className="print-only">C2, assessment day,</span> to list the failed tests here.
        </p>
      ) : failed.length === 0 ? (
        <p className="mt-4 font-semibold">All five tests passed in the practice assessment for {company.name}.</p>
      ) : (
        <ol className="mt-6 grid gap-8">
          {failed.map((t, i) => (
            <li key={t} className="break-inside-avoid border-t-2 border-fg pt-3">
              <p className="flex flex-wrap items-baseline gap-2">
                <span className="mono inline-flex h-6 items-center bg-primary px-1.5 text-xs font-bold text-primary-fg">{String(i + 1).padStart(2, '0')}</span>
                <span className="h3">
                  {t} {text.tests[t].title}: failed
                </span>
                <RefChip id={text.tests[t].ref} compact />
              </p>
              <p className="mono mt-1 text-xs uppercase text-muted">On: {items[t].filter((x) => x.result === 'fail').map((x) => x.label).join(' · ')}</p>
              <div className="mt-3 grid gap-4">
                <Field label="Fix, for every device and account" value={row(t).action} onChange={setRow(t, 'action')} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Owner" value={row(t).owner} onChange={setRow(t, 'owner')} multiline={false} />
                  <Field label="Done by" value={row(t).date} onChange={setRow(t, 'date')} multiline={false} type="date" />
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      {started && allChecked && hidden.length > 0 && (
        <section aria-labelledby="plus-hidden" className="mt-8 break-inside-avoid border-2 border-dashed border-fg p-3" data-testid="sheet-plus-hidden">
          <h2 id="plus-hidden" className="h3">
            Not tested, still a risk
          </h2>
          <p className="mt-1 text-sm">The assessor didn’t sample these devices, but they have the same problems. Fix them too:</p>
          <ul className="mt-1 list-disc pl-5 text-sm">
            {hidden.map((h) => (
              <li key={h.key}>
                {h.label}: {[...new Set(h.items.map((i) => text.tests[i.test].title))].join(', ')}
              </li>
            ))}
          </ul>
          <p className="no-print mt-2 text-sm">
            <Link className="link" href="/plus/report/">
              Full results report with owners and dates
            </Link>
          </p>
        </section>
      )}
      <div className="mt-8">
        <Field label={text.sheet.noteLabel} value={sheet.note} onChange={(v) => save({ ...sheet, note: v })} />
      </div>

      <section aria-labelledby="plus-resources" className="mt-6">
        <h2 id="plus-resources" className="h2">
          Official sources
        </h2>
        <OfficialResources className="mt-2" />
      </section>

      <PrintBar onReset={() => save(suggested)} />
      <Disclaimer className="mt-6" />
    </article>
  );
}
