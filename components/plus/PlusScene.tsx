'use client';

/**
 * Module C: the factory during assessment day and the retest. The assessor walks the aisles to each station;
 * a spotlight picks the sample; each test plays its check on the sampled devices. Loaded with the 3D view.
 */
import { useEffect, useMemo, useState } from 'react';
import { buildLayout } from '@/lib/factory/layout';
import { controlCue, mfaCue, radarCue, spotlightCue, testFileCue, type Cue, type FxContext } from '@/lib/fx/engine';
import type { PlusItem, PlusTestId } from '@/lib/engine/plus';
import type { AssetStatus } from '@/lib/engine/progress';
import { FxStage } from '@/components/fx/FxStage';
import type { SceneSelectProps } from '@/components/fx/SelectedAsset';
import { usePrefersReducedMotion } from '@/lib/client/env';
import { usePlus } from './usePlus';

export type PlusEvent = { key: string; kind: 'sample' } | { key: string; kind: 'test'; test: PlusTestId } | { key: string; kind: 'retest'; newSample: string[] };

/** One result per device: it passes only if every item for it passed. */
function byAsset(items: PlusItem[]): { assetId: string; ok: boolean }[] {
  const m = new Map<string, boolean>();
  for (const i of items) if (i.assetId) m.set(i.assetId, (m.get(i.assetId) ?? true) && i.result === 'pass');
  return [...m].map(([assetId, ok]) => ({ assetId, ok }));
}

function testCues(ctx: FxContext, key: string, test: PlusTestId, items: PlusItem[]): Cue[] {
  const devices = byAsset(items);
  const together = (cs: (Cue | null)[]) => cs.filter((c): c is Cue => !!c).map((c, i) => ({ ...c, parallel: i > 0 }));
  switch (test) {
    case 'CEP-01':
      return [radarCue(ctx, key, items.map((i) => i.assetId).filter((x): x is string => !!x))];
    case 'CEP-02':
      return together(devices.map((d, i) => controlCue(ctx, `${key}:${i}`, d.assetId, 'securityUpdates', d.ok ? 'best' : 'ineffective')));
    case 'CEP-03':
      return together(devices.map((d, i) => testFileCue(ctx, `${key}:${i}`, d.assetId, d.ok)));
    case 'CEP-04': {
      const c = mfaCue(ctx, key, devices);
      return c ? [c] : [];
    }
    case 'CEP-05':
      return together(devices.map((d, i) => controlCue(ctx, `${key}:${i}`, d.assetId, 'userAccessControl', d.ok ? 'best' : 'ineffective')));
  }
}

export default function PlusScene({
  events,
  highlight,
  statuses,
  assessorAt,
  presenter = false,
  className = 'relative h-[300px] lg:h-[440px]',
  selectedAsset,
  onSelectAsset,
}: SceneSelectProps & {
  events: PlusEvent[];
  highlight?: Map<string, string>;
  statuses?: Map<string, AssetStatus>;
  assessorAt?: string | null;
  presenter?: boolean;
  className?: string;
}) {
  const { company, items, sample, allUnits } = usePlus();
  const layout = useMemo(() => buildLayout(company, 'scene'), [company]);
  const reducedMotion = usePrefersReducedMotion();
  const ctx = useMemo(() => ({ company, layout }), [company, layout]);
  const unitAsset = (k: string) => allUnits.find((u) => u.key === k)?.assetId;
  const candidates = useMemo(() => allUnits.map((u) => u.assetId), [allUnits]);

  // Events are turned into cues once, when they arrive, so later changes (a new answer) don't replay them.
  const [cues, setCues] = useState<Cue[]>([]);
  const [seen, setSeen] = useState(0);
  if (events.length !== seen) {
    const fresh = events.slice(seen).flatMap((e): Cue[] => {
      if (e.kind === 'sample') {
        const c = spotlightCue(ctx, e.key, candidates, sample.map(unitAsset).filter((x): x is string => !!x), 'sweep');
        return c ? [c] : [];
      }
      if (e.kind === 'retest') {
        const c = spotlightCue(ctx, e.key, candidates, e.newSample.map(unitAsset).filter((x): x is string => !!x), 'brackets');
        return c ? [c] : [];
      }
      return testCues(ctx, e.key, e.test, items[e.test]);
    });
    setSeen(events.length);
    // Each test starts from a clean scene: the previous test's marks would only confuse.
    const newTest = events.slice(seen).some((e) => e.kind === 'test');
    setCues((c) => (newTest ? fresh : [...c, ...fresh]));
  }

  // Don't reveal the sample's brackets until the spotlight has landed.
  const last = events[events.length - 1];
  const picking = last && last.kind !== 'test' ? last.key : null;
  const [revealed, setRevealed] = useState<string | null>(null);
  useEffect(() => {
    if (!picking) return;
    const t = window.setTimeout(() => setRevealed(picking), reducedMotion ? 0 : 3200 * (presenter ? 1.35 : 1) * 0.72);
    return () => window.clearTimeout(t);
  }, [picking, reducedMotion, presenter]);
  const hide = picking !== null && revealed !== picking;

  return (
    <FxStage
      company={company}
      layout={layout}
      cues={cues}
      statuses={statuses}
      highlight={hide ? undefined : highlight}
      assessorAt={assessorAt}
      presenter={presenter}
      followCamera
      interactiveInFullScreen
      selectedAsset={selectedAsset}
      onSelectAsset={onSelectAsset}
      className={className}
      label={`The ${company.name} site on assessment day. The assessor and the sampled devices are marked; each check is described below the picture.`}
      logTitle="Assessor"
      logLines={2}
    />
  );
}
