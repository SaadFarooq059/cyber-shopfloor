'use client';

/**
 * Selecting a device in the 3D view of a module page (full screen, where the view is interactive): which device is
 * selected, a callback for the page to bring that device's part of the panel into view, and a line in the panel that
 * says what's selected (or how to use the view).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Company } from '@/lib/schema/company';

export type SceneSelectProps = { selectedAsset?: string | null; onSelectAsset?: (assetId: string | null) => void };

export function useSceneSelection(onPick?: (assetId: string) => void) {
  const [selected, setSelected] = useState<string | null>(null);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });
  const onSelectAsset = useCallback((id: string | null) => {
    setSelected(id);
    if (id) pick.current?.(id);
  }, []);
  const clear = useCallback(() => setSelected(null), []);
  return { selected, onSelectAsset, clear };
}

/** Scrolls an element of the panel into view (after the next paint, so a newly opened area is there). */
export function revealInPanel(id: string) {
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' })));
}

/** Full screen only: what's selected in the 3D view, or how to use it. */
export function SelectedAssetNote({ company, selected, detail, onClear }: { company: Company; selected: string | null; detail?: string; onClear: () => void }) {
  const asset = selected ? company.assets.find((a) => a.id === selected) : undefined;
  return (
    <div className="fs-only mt-1 flex-wrap items-center gap-x-3 gap-y-1 text-sm" data-testid="fs-selected" aria-live="polite">
      {asset ? (
        <>
          <span>
            Selected in 3D: <strong>{asset.name}</strong>
            {detail ? <span className="text-muted"> · {detail}</span> : null}
          </span>
          <button type="button" className="link text-sm" onClick={onClear}>
            Clear
          </button>
        </>
      ) : (
        <span className="text-muted">3D view: drag to turn, wheel or pinch to zoom, click a device to select it.</span>
      )}
    </div>
  );
}
