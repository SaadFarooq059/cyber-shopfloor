'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { IMPACT_KEYS } from '@/lib/schema/keys';
import { meterLevel } from '@/lib/engine/run';
import { ImpactMeter } from '@/components/ui/Meter';
import { RefChip } from '@/components/ui/RefChip';
import { ScreenView } from './ScreenView';
import { FullScreenRoot } from '@/components/ui/FullScreen';
import { IMPACT_LABELS, ROLE_LABELS } from './labels';
import { VERDICT_TONE, VerdictBadge } from './verdict';
import type { ScenarioController } from './useScenarioRun';

export type PlayerMode = 'learner' | 'facilitator';

// The factory and its effects load with the 3D view, after the scenario itself (keeps first load small).
// Panels that are never on screen when the page opens (no scenario starts with a sequence; the outcome comes last)
// load in their own chunk, fetched as soon as the player has mounted so they're ready before they're needed.
// Held in state rather than React.lazy so nothing suspends mid-scenario (fast presenter key presses stay in order).
type Panels = typeof import('./ScenarioPanels');
let panelsModule: Panels | null = null;
const loadPanels = () => import('./ScenarioPanels').then((m) => (panelsModule = m));

const ScenarioScene = dynamic(() => import('./ScenarioScene'), { ssr: false, loading: () => <div className="h-52 border border-border bg-surface lg:h-72" /> });

/**
 * Scenario player (SPEC §7). Left: the screen the character sees. Right: impact meters and role.
 * Bottom: what to do next. Used by the learner route, the factory overlay and facilitator mode.
 */
export function ScenarioPlayer({
  ctl,
  mode = 'learner',
  headingLevel = 1,
  endActions,
}: {
  ctl: ScenarioController;
  mode?: PlayerMode;
  headingLevel?: 1 | 2;
  /** Extra buttons on the outcome screen (e.g. "Next scenario" in a playlist). */
  endActions?: React.ReactNode;
}) {
  const { scenario, run, step } = ctl;
  const presenter = mode === 'facilitator';
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  const H = headingLevel === 1 ? 'h1' : 'h2';
  // Latest effect, repeated beside the choices on narrow screens where the factory view is scrolled away.
  const [onSite, setOnSiteState] = useState('');
  // Only narrow screens show it; skip the re-render elsewhere (the factory view is already beside the choices).
  const setOnSite = useCallback((t: string) => {
    if (window.matchMedia?.('(max-width: 1023px)').matches) setOnSiteState(t);
  }, []);

  const [panels, setPanels] = useState<Panels | null>(panelsModule);
  useEffect(() => {
    if (panelsModule) return;
    let live = true;
    void loadPanels().then((m) => live && setPanels(m));
    return () => {
      live = false;
    };
  }, []);
  const SequencePanel = panels?.SequencePanel;
  const OutcomeSummary = panels?.OutcomeSummary;

  // Move focus to the new step for keyboard and screen-reader users (not on first load).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    stepHeading.current?.focus();
  }, [run.stepId]);

  const interactiveFlags = step.type === 'message' && !run.finished;
  const screenTags = ctl.screen ? (ctl.flagTags[ctl.screen.id] ?? {}) : {};

  return (
    <div className={presenter ? 'presenter' : ''} data-testid="scenario-player">
      <header className="grid gap-x-6 gap-y-2 border-b border-border pb-4 sm:grid-cols-[auto_1fr]">
        <span className="secnum text-fg" aria-hidden="true">
          {scenario.id}
        </span>
        <div className="min-w-0">
          <p className="eyebrow">Module A · Cyber Security Awareness · incident {scenario.id}</p>
          <H className="h1 mt-1">{scenario.title}</H>
          <p className="mt-1 max-w-[70ch] text-muted">{scenario.summary}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="mono text-xs uppercase text-muted">
              You are: {scenario.roles.map((r) => ROLE_LABELS[r]).join(' / ')} · about {scenario.estimatedMinutes} min
            </span>
            {scenario.learningAidRefs.map((r) => (
              <RefChip key={r} id={r} compact />
            ))}
          </div>
        </div>
      </header>

      {/* Full screen: the scene fills the screen, the screens, impact and choices become a panel over it (trainer
          mode: Shift+F, since F shows the feedback there). */}
      <FullScreenRoot label={`Scenario ${scenario.id}`} shortcut={presenter ? 'shift+f' : 'f'} className="mt-3 [&>[data-fs-panel]>div]:mt-0">
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_auto_1fr]" data-fs-stack="">
          <section aria-label="What you see" className="min-w-0 lg:col-start-1 lg:row-start-1">
            <div key={ctl.screen?.id} className="animate-fade-in">
              <ScreenView
                step={ctl.screen}
                tags={screenTags}
                onTag={(key, cat) => ctl.screen && ctl.tag(ctl.screen.id, key, cat)}
                interactive={interactiveFlags}
                revealed={ctl.flagsRevealed || run.finished}
              />
            </div>
          </section>
          <aside aria-label="On site" className="h-fit lg:sticky lg:top-16 lg:col-start-2 lg:row-span-3 lg:row-start-1" data-fs-scene="">
            <ScenarioScene ctl={ctl} presenter={presenter} onBusy={presenter ? ctl.setFxBusy : undefined} onLatest={setOnSite} />
          </aside>
          <section aria-label="Impact" className="min-w-0 border border-border bg-surface lg:col-start-1 lg:row-start-2">
            <div className="panel-h">
              <p className="eyebrow">Impact on the business</p>
              <p className="eyebrow">0–100 · orange from High, red at Severe</p>
            </div>
            <div className="grid gap-x-6 gap-y-2.5 p-3 md:grid-cols-2">
              {IMPACT_KEYS.map((k) => (
                <ImpactMeter key={k} label={IMPACT_LABELS[k]} value={run.meters[k]} large={presenter} />
              ))}
            </div>
          </section>
  
        <section aria-labelledby="step-heading" className="min-w-0 self-start border border-border-strong bg-surface p-4 sm:p-5 lg:col-start-1 lg:row-start-3">
          <p className="eyebrow">
            Step {String(ctl.stepNumber).padStart(2, '0')} ·{' '}
            {run.finished ? 'Outcome' : step.type === 'decision' ? 'Your decision' : step.type === 'sequence' ? 'Put in order' : 'Read and look'}
          </p>
          <h2 id="step-heading" ref={stepHeading} tabIndex={-1} className="h2 mt-1">
            {run.finished ? 'How it turned out' : step.type === 'decision' ? step.prompt : step.type === 'sequence' ? step.prompt : stepTitle(step.type)}
            <span className="sr-only"> (step {ctl.stepNumber})</span>
          </h2>
          <div key={run.stepId + String(run.finished)} className="animate-fade-in mt-4">
            {step.type === 'message' && !run.finished && (
              <div>
                {(step.redFlags?.length ?? 0) > 0 && (
                  <p className="mb-4 max-w-[70ch] text-muted">
                    Look for red flags: select any phrase that seems off and tag it as Unexpected, Urgent, Unusual or Secret.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary" onClick={ctl.next} disabled={ctl.fxBusy}>
                    Next step
                  </button>
                  {(step.redFlags?.length ?? 0) > 0 && !ctl.flagsRevealed && (
                    <button type="button" className="btn" onClick={ctl.revealFlags}>
                      Show the red flags
                    </button>
                  )}
                </div>
              </div>
            )}
            {step.type === 'event' && !run.finished && (
              <button type="button" className="btn btn-primary" onClick={ctl.next} disabled={ctl.fxBusy}>
                Next step
              </button>
            )}
            {ctl.fxBusy && <p className="mono mt-2 text-sm uppercase text-muted">Effect playing…</p>}
            {step.type === 'decision' && <DecisionPanel ctl={ctl} presenter={presenter} />}
            {step.type === 'sequence' && SequencePanel && <SequencePanel ctl={ctl} />}
            {run.finished && OutcomeSummary && <OutcomeSummary ctl={ctl} presenter={presenter} endActions={endActions} />}
          </div>
          {onSite && (
            <p className="mt-4 flex flex-wrap items-baseline gap-x-2 border-l-4 border-fg bg-surface-2 px-2 py-1 text-sm lg:hidden">
              <span className="eyebrow">On site</span>
              <span className="min-w-0 flex-1">{onSite}</span>
              <a className="link" href="#scenario-scene">
                Show the factory
              </a>
            </p>
          )}
        </section>
        </div>
      </FullScreenRoot>

      <LiveAnnouncer ctl={ctl} />
    </div>
  );
}

function stepTitle(type: string): string {
  return type === 'message' ? 'Read the message' : 'What happens';
}

function DecisionPanel({ ctl, presenter }: { ctl: ScenarioController; presenter: boolean }) {
  const step = ctl.step;
  if (step.type !== 'decision') return null;
  const pending = step.choices.find((c) => c.id === ctl.pendingChoiceId);
  const locked = ctl.feedbackShown;
  const votes = ctl.votes[step.id] ?? {};

  return (
    <div>
      <ol className="grid gap-2.5" aria-label="Choices">
        {step.choices.map((c, i) => {
          const selected = c.id === ctl.pendingChoiceId;
          const revealed = selected && locked;
          return (
            <li key={c.id} className="flex flex-wrap items-stretch gap-2">
              <button
                type="button"
                aria-pressed={selected}
                disabled={locked && !selected}
                onClick={() => ctl.selectChoice(c.id, !presenter)}
                className={`group flex min-h-14 flex-1 items-center gap-3 border px-3 py-2.5 text-left font-medium ${
                  revealed
                    ? `${VERDICT_TONE[c.verdict]} border-2 text-fg`
                    : selected
                      ? 'border-2 border-fg bg-surface-2'
                      : 'border-border-strong bg-surface hover:border-fg disabled:opacity-60'
                }`}
              >
                <span
                  className={`mono inline-flex h-8 w-8 shrink-0 items-center justify-center border text-sm font-bold ${
                    selected ? 'border-primary-border bg-primary text-primary-fg' : 'border-border-strong text-fg'
                  }`}
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <span className="flex-1">
                  {c.label}
                  {selected && <span className="sr-only"> (selected)</span>}
                </span>
                {revealed && <VerdictBadge verdict={c.verdict} />}
              </button>
              {presenter && (
                <label className="flex items-center gap-2 text-sm">
                  Votes
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    className="field w-20"
                    value={votes[c.id] ?? ''}
                    onChange={(e) => ctl.setVote(step.id, c.id, Number(e.target.value) || 0)}
                    aria-label={`Votes for choice ${i + 1}`}
                  />
                </label>
              )}
            </li>
          );
        })}
      </ol>

      {presenter && !locked && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn" disabled={!pending} onClick={ctl.showFeedback}>
            Show the feedback <span className="kbd">F</span>
          </button>
          <button type="button" className="btn btn-primary" disabled={!pending || ctl.fxBusy} onClick={ctl.next}>
            Go with the group’s choice <span className="kbd text-fg">→</span>
          </button>
        </div>
      )}

      {pending && locked && (
        <div className={`mt-4 border border-l-4 p-4 ${VERDICT_TONE[pending.verdict]}`} role="status">
          <VerdictBadge verdict={pending.verdict} large />
          <p className="mt-2 text-lg text-fg">{pending.feedback}</p>
          <EffectsLine effects={pending.effects} />
          <p className="mt-2">
            <RefChip id={pending.learningAidRef} />
          </p>
          <button type="button" className="btn btn-primary mt-4" onClick={ctl.next} autoFocus={!presenter} disabled={ctl.fxBusy}>
            Next step
          </button>
        </div>
      )}
    </div>
  );
}

function EffectsLine({ effects }: { effects: Partial<Record<(typeof IMPACT_KEYS)[number], number>> }) {
  const parts = IMPACT_KEYS.filter((k) => (effects[k] ?? 0) > 0);
  if (!parts.length) return <p className="mt-2 text-sm text-fg">No added impact.</p>;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-fg">
      <span className="font-semibold">Impact:</span>
      {parts.map((k) => (
        <span key={k} className="chip bg-surface text-fg">
          {IMPACT_LABELS[k]} <span className="mono">+{effects[k]}</span>
        </span>
      ))}
    </p>
  );
}

/** Announces meter changes after each decision for screen-reader users. */
function LiveAnnouncer({ ctl }: { ctl: ScenarioController }) {
  const last = ctl.run.decisions[ctl.run.decisions.length - 1];
  const changed = last ? IMPACT_KEYS.filter((k) => (last.effects[k] ?? 0) > 0) : [];
  const text = last
    ? changed.length
      ? `Impact now: ${changed.map((k) => `${IMPACT_LABELS[k]} ${ctl.run.meters[k]}, ${meterLevel(ctl.run.meters[k])}`).join('; ')}.`
      : 'No added impact.'
    : '';
  return (
    <p className="sr-only" aria-live="polite">
      {text}
    </p>
  );
}
