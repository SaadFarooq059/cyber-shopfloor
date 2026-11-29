'use client';

import { useEffect, useRef } from 'react';
import type { AvailableScenario } from '@/components/providers/ContentProvider';
import { ScenarioPlayer } from '@/components/scenario/ScenarioPlayer';
import { useScenarioRun } from '@/components/scenario/useScenarioRun';
import { useProgress } from '@/lib/store/progress';

/** Scenario player as an overlay on the factory (SPEC §16). Native <dialog> traps focus and closes on Esc. */
export default function ScenarioOverlay({
  item,
  companyId,
  onClose,
  reducedMotion,
}: {
  item: AvailableScenario;
  companyId: string;
  onClose: () => void;
  reducedMotion: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const save = useProgress((s) => s.saveScenario);
  const ctl = useScenarioRun(item.scenario, (result) => save(companyId, item.raw.id, result));

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    // Let the camera fly to the zone first, then open the player over it.
    const t = window.setTimeout(() => d.open || d.showModal(), reducedMotion ? 0 : 700);
    // No close() on cleanup: unmounting removes the dialog from the top layer anyway, and closing here
    // would fire onClose during React's development double-run of effects.
    return () => window.clearTimeout(t);
  }, [reducedMotion]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="overlay-title"
      onClose={onClose}
      className="m-auto h-full max-h-none w-full max-w-none border border-border-strong bg-bg p-0 text-fg backdrop:bg-black/60 sm:h-auto sm:max-h-[92vh] sm:w-[min(72rem,95vw)]"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2">
        <p id="overlay-title" className="mono text-sm font-semibold uppercase tracking-wider">
          Scenario {item.scenario.id}
        </p>
        <button type="button" className="btn btn-sm" onClick={() => ref.current?.close()}>
          Close scenario
        </button>
      </div>
      <div className="p-4">
        <ScenarioPlayer
          ctl={ctl}
          headingLevel={2}
          endActions={
            <button type="button" className="btn btn-primary" onClick={() => ref.current?.close()}>
              Back to the factory
            </button>
          }
        />
      </div>
    </dialog>
  );
}
