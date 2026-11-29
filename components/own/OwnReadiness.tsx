'use client';

/**
 * Readiness questions for the user's own company (SPEC §19.1): for each device or service, the questions that apply
 * to its type, answered Yes / No / Not sure. Saving rebuilds the company, so "No" and "Not sure" become Module B
 * findings and Module C follows them.
 */
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useOwnContent } from '@/components/providers/ContentProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { useProgress } from '@/lib/store/progress';
import { saveOwnRecord, useOwnState } from '@/lib/own/registry';
import { answeredCount, questionsFor } from '@/lib/own/readiness';
import type { Answer, OwnRecord, Readiness } from '@/lib/own/types';
import { ErrorSummary } from './fields';

export function OwnReadiness() {
  const own = useOwnContent();
  const params = useSearchParams();
  const { status, records } = useOwnState();
  const selected = useProgress((s) => s.companyId);
  const id = params.get('id') ?? selected ?? '';
  const record = records.find((r) => r.id === id);

  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
      <PageHeader mark="Y" eyebrow={`Your own company · ${own.privacyNote}`} title={record ? `Readiness questions: ${record.company.name}` : 'Readiness questions'}>
        <p className="text-fg">For each device or service, answer the questions that apply. Be honest: a &ldquo;No&rdquo; or &ldquo;Not sure&rdquo; is what makes the modules and the report useful.</p>
        <p className="mt-3">{own.notCertification}</p>
      </PageHeader>
      {status === 'idle' || status === 'loading' ? (
        <p role="status" className="mt-6">
          Loading your company…
        </p>
      ) : !record ? (
        <p className="mt-6">
          No company of your own is selected on this device.{' '}
          <Link className="link" href="/my-company/">
            Create or choose one
          </Link>
          .
        </p>
      ) : (
        <Questions key={record.id} record={record} />
      )}
    </main>
  );
}

function Questions({ record }: { record: OwnRecord }) {
  const own = useOwnContent();
  const setCompany = useProgress((s) => s.setCompany);
  const [answers, setAnswers] = useState<Readiness>(record.readiness);
  const [state, setState] = useState<{ kind: 'idle' | 'saving' } | { kind: 'saved'; stored: boolean; findings: number } | { kind: 'error'; errors: string[] }>({ kind: 'idle' });
  const assets = record.draft.assets;
  const n = answeredCount(assets, answers, own);
  const labels: Record<Answer, string> = own.answers;

  const set = (assetId: string, qid: string, a: Answer) => {
    setAnswers((r) => ({ ...r, [assetId]: { ...r[assetId], [qid]: a } }));
    if (state.kind === 'saved') setState({ kind: 'idle' });
  };

  const save = async () => {
    setState({ kind: 'saving' });
    const { buildOwn } = await import('@/lib/own/build');
    const r = buildOwn(record.draft, answers, own, { id: record.id });
    if (!r.ok) return setState({ kind: 'error', errors: r.errors });
    const stored = await saveOwnRecord(r.record);
    setCompany(r.record.id);
    setState({ kind: 'saved', stored, findings: r.record.company.assets.reduce((k, a) => k + a.findings.length, 0) });
    requestAnimationFrame(() => document.getElementById('readiness-status')?.focus());
  };

  if (!assets.length)
    return (
      <p className="mt-6">
        Add some devices or services first, on the <Link className="link" href="/my-company/">Your own company</Link> page (Edit).
      </p>
    );

  return (
    <div className="mt-6 grid gap-6">
      <p className="mono text-sm uppercase text-muted" aria-live="polite">
        {n.answered} of {n.total} answered
      </p>
      {assets.map((a) => {
        const qs = questionsFor(a.category, own);
        return (
          <section key={a.id} aria-labelledby={`h-${a.id}`} className="border border-border bg-surface">
            <div className="panel-h">
              <h2 id={`h-${a.id}`} className="h3">
                {a.name}
                {a.units && a.units > 1 ? ` (${a.units})` : ''}
              </h2>
              <p className="eyebrow">{own.labels.categories[a.category]}</p>
            </div>
            <div className="divide-y divide-border">
              {qs.map((q) => (
                <fieldset key={q.id} className="grid gap-2 p-3 md:grid-cols-[1fr_auto] md:items-center">
                  <legend className="sr-only">
                    {a.name}: {q.text}
                  </legend>
                  <div aria-hidden="true">
                    <p className="font-semibold">
                      {q.text} {q.autoFail && <span className="badge badge-warn ml-1 align-middle">Must-have</span>}
                    </p>
                    <p className="text-sm text-muted">{q.hint}</p>
                  </div>
                  <p className="sr-only">{q.hint}{q.autoFail ? ' A gap here is an automatic fail in the real assessment.' : ''}</p>
                  <div className="flex flex-wrap gap-2">
                    {(['yes', 'no', 'unsure'] as const).map((v) => {
                      const on = answers[a.id]?.[q.id] === v;
                      return (
                        <label key={v} className={`choice flex min-h-11 cursor-pointer items-center gap-2 border px-3 ${on ? 'border-fg bg-surface-2 font-semibold' : 'border-border'}`}>
                          <input type="radio" className="h-4 w-4 accent-[var(--primary)]" name={`${a.id}-${q.id}`} value={v} checked={on} onChange={() => set(a.id, q.id, v)} />
                          {labels[v]}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
          </section>
        );
      })}
      {state.kind === 'error' && <ErrorSummary title="These answers couldn't be saved:" errors={state.errors} />}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary" onClick={save} disabled={state.kind === 'saving'}>
          {state.kind === 'saving' ? 'Saving…' : 'Save answers'}
        </button>
        <Link className="btn" href="/my-company/">
          Back to your company
        </Link>
      </div>
      {state.kind === 'saved' && (
        <div id="readiness-status" tabIndex={-1} role="status" className="border border-l-4 border-ok border-l-ok bg-ok-soft px-4 py-3">
          <p>
            Saved {state.stored ? 'on this device' : 'for this visit only'}: {state.findings} {state.findings === 1 ? 'gap or check' : 'gaps and checks'} to work through.
          </p>
          <p className="mt-1 flex flex-wrap gap-x-4">
            <Link className="link" href="/essentials/controls/">
              Fix them in Module B
            </Link>
            <Link className="link" href="/report/">
              See your readiness report
            </Link>
            <Link className="link" href="/company/">
              See your factory
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
