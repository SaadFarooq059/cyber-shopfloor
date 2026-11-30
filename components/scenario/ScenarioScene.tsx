'use client';

/**
 * Module A: the factory beside the scenario, playing the scenario's fx cues as the learner moves through it.
 * Loaded lazily (with the 3D view), so the scenario page's first load doesn't grow.
 */
import { useMemo } from 'react';
import { useCompany } from '@/components/providers/ContentProvider';
import { buildLayout } from '@/lib/factory/layout';
import { collectCues, resolveCue } from '@/lib/fx/engine';
import { FxStage } from '@/components/fx/FxStage';
import type { ScenarioController } from './useScenarioRun';

export default function ScenarioScene({
  ctl,
  presenter,
  onBusy,
  onLatest,
}: {
  ctl: ScenarioController;
  presenter: boolean;
  onBusy?: (busy: boolean) => void;
  onLatest?: (text: string) => void;
}) {
  const company = useCompany();
  const layout = useMemo(() => buildLayout(company, 'scene'), [company]);
  const { scenario, run, step } = ctl;
  const pending = ctl.feedbackShown && ctl.pendingChoiceId && step.type === 'decision' ? { stepId: step.id, choiceId: ctl.pendingChoiceId } : null;
  const raw = collectCues(scenario, run.path, run.decisions, pending);
  const sig = raw.map((r) => r.key).join('|');
  const cues = useMemo(
    () => raw.map((r) => resolveCue(r.cue, r.key, { company, layout })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sig, company, layout, scenario],
  );
  const zone = company.zones.find((z) => z.type === scenario.zoneType);
  return (
    <FxStage
      company={company}
      layout={layout}
      cues={cues}
      focusZoneId={zone?.id ?? null}
      presenter={presenter}
      onBusy={onBusy}
      className={`relative ${presenter ? 'h-80 lg:h-[26rem]' : 'h-52 lg:h-72'}`}
      logLines={3}
      onLatest={onLatest}
      id="scenario-scene"
      label={`The ${company.name} site, showing what happens in this incident. Each effect is described in the list below the picture.`}
      logTitle="On site"
    />
  );
}
