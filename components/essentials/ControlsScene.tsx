'use client';

/** B2: the factory beside the findings; each fix plays its control's animation on the device. Loaded with the 3D view. */
import { useMemo } from 'react';
import { useCompany, useCompanyProgress } from '@/components/providers/ContentProvider';
import { buildLayout } from '@/lib/factory/layout';
import { controlCue, type Cue, type FixVerdict } from '@/lib/fx/engine';
import { assetStatuses } from '@/lib/engine/progress';
import type { ControlKey } from '@/lib/schema/common';
import { FxStage } from '@/components/fx/FxStage';
import type { SceneSelectProps } from '@/components/fx/SelectedAsset';

export type FixEvent = { key: string; assetId: string; control: ControlKey; verdict: FixVerdict };

export default function ControlsScene({ events, zoneId, selectedAsset, onSelectAsset }: { events: FixEvent[]; zoneId: string | null } & SceneSelectProps) {
  const company = useCompany();
  const progress = useCompanyProgress();
  const layout = useMemo(() => buildLayout(company, 'scene'), [company]);
  const cues = useMemo(() => events.map((e) => controlCue({ company, layout }, e.key, e.assetId, e.control, e.verdict)).filter((c): c is Cue => !!c), [events, company, layout]);
  const statuses = useMemo(() => assetStatuses(company, [], progress), [company, progress]);
  return (
    <FxStage
      company={company}
      layout={layout}
      cues={cues}
      statuses={statuses}
      focusZoneId={zoneId}
      interactiveInFullScreen
      selectedAsset={selectedAsset}
      onSelectAsset={onSelectAsset}
      className="relative h-56"
      label={`The ${company.name} site. Each fix you choose is shown on its device; the result is described below the picture.`}
      logTitle="Fixes"
      logLines={2}
    />
  );
}
