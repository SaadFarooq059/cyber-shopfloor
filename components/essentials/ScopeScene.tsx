'use client';

/** B1: the factory beside the scope list. The boundary redraws round what's in scope. Loaded with the 3D view. */
import dynamic from 'next/dynamic';
import { useMemo } from 'react';
import { useCompany, useCompanyProgress } from '@/components/providers/ContentProvider';
import { buildLayout } from '@/lib/factory/layout';
import { scopeCue, type Cue } from '@/lib/fx/engine';
import { FxStage } from '@/components/fx/FxStage';
import type { SceneSelectProps } from '@/components/fx/SelectedAsset';
import { PALETTE } from '@/components/factory/palette';
import { usePrefersReducedMotion, useResolvedTheme } from '@/lib/client/env';

const ScopeBoundary = dynamic(() => import('@/components/fx/ScopeBoundary'), { ssr: false });

export type ScopeEvent = { key: string; assetId: string; answer: 'in' | 'out' | 'advice' };

export default function ScopeScene({ events, selectedAsset, onSelectAsset }: { events: ScopeEvent[] } & SceneSelectProps) {
  const company = useCompany();
  const progress = useCompanyProgress();
  const theme = useResolvedTheme() ?? 'light';
  const reducedMotion = usePrefersReducedMotion();
  const layout = useMemo(() => buildLayout(company, 'scene'), [company]);
  const cues = useMemo(() => events.map((e) => scopeCue({ company, layout }, e.key, e.assetId, e.answer)).filter((c): c is Cue => !!c), [events, company, layout]);
  const inScope = useMemo(() => Object.entries(progress.scope).filter(([, v]) => v === 'in').map(([k]) => k), [progress.scope]);
  const advice = useMemo(() => Object.entries(progress.scope).filter(([, v]) => v === 'advice').map(([k]) => k), [progress.scope]);
  return (
    <FxStage
      company={company}
      layout={layout}
      cues={cues}
      followCamera={false}
      interactiveInFullScreen
      selectedAsset={selectedAsset}
      onSelectAsset={onSelectAsset}
      className="relative h-60 lg:h-80"
      label={`The ${company.name} site. A dashed line is drawn round the ${inScope.length} devices you placed in scope; ${advice.length} marked check / seek advice carry a question mark.`}
      logTitle="Scope"
      logLines={2}
    >
      <ScopeBoundary layout={layout} inScope={inScope} advice={advice} colour={PALETTE[theme].select} reducedMotion={reducedMotion} />
    </FxStage>
  );
}
