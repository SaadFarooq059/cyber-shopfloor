'use client';

/** Sequence step and end-of-scenario outcome panels for the scenario player, split out of the page's first load. */
import Link from 'next/link';
import { scoreFlags } from '@/lib/engine/run';
import { RefChip } from '@/components/ui/RefChip';
import { ResourceLinks } from '@/components/resources/ResourceLinks';
import { Pill } from '@/components/ui/Pill';
import { VERDICT_LEFT, VerdictBadge } from './verdict';
import type { ScenarioController } from './useScenarioRun';

export function SequencePanel({ ctl }: { ctl: ScenarioController }) {
  const step = ctl.step;
  if (step.type !== 'sequence') return null;
  const label = (id: string) => step.items.find((i) => i.id === id)?.label ?? id;
  const checked = ctl.sequenceChecked;
  const correct = ctl.sequenceOrder.filter((id, i) => step.correctOrder[i] === id).length;

  return (
    <div>
      <p className="text-muted">Use Up and Down to put the steps in order, then check it.</p>
      <ol className="mt-3 grid gap-2">
        {ctl.sequenceOrder.map((id, i) => {
          const right = step.correctOrder[i] === id;
          return (
            <li
              key={id}
              className={`flex flex-wrap items-center gap-3 border p-2.5 ${
                checked ? (right ? 'border-ok bg-ok-soft' : 'border-bad-bar bg-bad-soft') : 'border-border bg-surface'
              }`}
            >
              <span className="mono inline-flex h-8 w-8 shrink-0 items-center justify-center bg-primary text-sm font-bold text-primary-fg">{String(i + 1).padStart(2, '0')}</span>
              <span className="min-w-0 flex-1">{label(id)}</span>
              {checked ? (
                <Pill tone={right ? 'ok' : 'bad'}>{right ? 'Right place' : `Should be step ${step.correctOrder.indexOf(id) + 1}`}</Pill>
              ) : (
                <span className="flex gap-1">
                  <button type="button" className="btn btn-sm" disabled={i === 0} onClick={() => ctl.moveSequenceItem(i, -1)} aria-label={`Move “${label(id)}” up`}>
                    Up
                  </button>
                  <button type="button" className="btn btn-sm" disabled={i === ctl.sequenceOrder.length - 1} onClick={() => ctl.moveSequenceItem(i, 1)} aria-label={`Move “${label(id)}” down`}>
                    Down
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {!checked ? (
        <button type="button" className="btn btn-primary mt-4" onClick={ctl.checkSequence}>
          Check the order
        </button>
      ) : (
        <div className="mt-4" role="status">
          <p className="text-lg font-semibold">
            {correct === step.correctOrder.length ? 'All in the right order.' : `${correct} of ${step.correctOrder.length} in the right place.`}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2">
            The order is: {step.correctOrder.map((id) => label(id).split(':')[0]).join(' → ')}. <RefChip id={step.learningAidRef} />
          </p>
          <button type="button" className="btn btn-primary mt-4" onClick={ctl.next} autoFocus disabled={ctl.fxBusy}>
            Next step
          </button>
        </div>
      )}
    </div>
  );
}

export function OutcomeSummary({ ctl, presenter, endActions }: { ctl: ScenarioController; presenter: boolean; endActions?: React.ReactNode }) {
  const { run, scenario } = ctl;
  const flags = scoreFlags(scenario, ctl.flagTags, run.path);
  return (
    <div className="space-y-4">
      {flags.total > 0 && (
        <p className="text-lg">
          Red flags spotted: <strong className="mono">{flags.found} of {flags.total}</strong>
        </p>
      )}
      <ol className="space-y-3" aria-label="Your decisions">
        {run.decisions.map((d, i) => (
          <li key={d.stepId} className={`animate-rise border border-l-4 border-border bg-surface-2 p-4 ${VERDICT_LEFT[d.verdict]}`} style={{ animationDelay: `${i * 0.35}s` }}>
            <p className="text-sm text-muted">{d.prompt}</p>
            <p className="mt-0.5 font-semibold">{d.label}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <VerdictBadge verdict={d.verdict} />
              <RefChip id={d.learningAidRef} />
            </div>
            <p className="mt-2">{d.feedback}</p>
          </li>
        ))}
        {run.sequences.map((q, i) => (
          <li key={q.stepId} className={`animate-rise border border-l-4 border-border bg-surface-2 p-4 ${q.correct ? 'border-l-ok' : 'border-l-warn'}`} style={{ animationDelay: `${(run.decisions.length + i) * 0.35}s` }}>
            <p className="font-semibold">{q.prompt}</p>
            <p className="mt-1">
              {q.correct ? 'You put all the steps in the right order.' : `${q.correctCount} of ${q.correctOrder.length} steps in the right place.`}
            </p>
            <p className="mt-2">
              <RefChip id={q.learningAidRef} />
            </p>
          </li>
        ))}
      </ol>
      <ResourceLinks context={`scenario:${scenario.id}`} />
      <div className="no-print flex flex-wrap gap-2">
        {endActions}
        <button type="button" className="btn" onClick={ctl.restart}>
          Play it again
        </button>
        {!presenter && (
          <>
            <Link className="btn" href="/debrief/">
              See the debrief
            </Link>
            <Link className="btn" href="/action-sheet/">
              Open the action sheet
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
