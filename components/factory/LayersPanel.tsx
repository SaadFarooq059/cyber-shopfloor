'use client';

import { LAYER_INFO, LAYER_KEYS, type LayerKey, type Layers } from '@/lib/factory/layers';

const GROUPS = [
  { id: 'site', title: 'Site' },
  { id: 'connections', title: 'Connections' },
  { id: 'modules', title: 'Module layers' },
] as const;

/** Layer switches shared by the 3D factory and the 2D plan. A real checkbox per layer, so it works with any input. */
export function LayersPanel({ layers, onChange, available }: { layers: Layers; onChange: (next: Layers) => void; available?: Partial<Record<LayerKey, boolean>> }) {
  return (
    <details className="group border border-border bg-surface" open>
      <summary className="panel-h cursor-pointer list-none">
        <span className="eyebrow">Layers</span>
        <span className="mono text-xs text-muted">
          {LAYER_KEYS.filter((k) => layers[k]).length} on <span aria-hidden="true">{'▾'}</span>
        </span>
      </summary>
      <div role="group" aria-label="Layers" className="flex flex-wrap gap-x-6 gap-y-2 px-3 py-2">
        {GROUPS.map((g) => (
          <fieldset key={g.id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <legend className="sr-only">{g.title}</legend>
            <span className="mono text-[0.7rem] font-semibold uppercase tracking-wider text-muted" aria-hidden="true">
              {g.title}
            </span>
            {LAYER_KEYS.filter((k) => LAYER_INFO[k].group === g.id).map((k) => {
              const off = available?.[k] === false;
              return (
                <label key={k} className={`choice flex min-h-9 items-center gap-1.5 text-sm ${off ? 'opacity-60' : 'cursor-pointer'}`} title={off ? 'Nothing to show yet' : LAYER_INFO[k].hint}>
                  <input
                    type="checkbox"
                    className="h-5 w-5 shrink-0 accent-[var(--brand)]"
                    checked={layers[k]}
                    disabled={off}
                    onChange={(e) => onChange({ ...layers, [k]: e.target.checked })}
                    aria-describedby={`layer-hint-${k}`}
                  />
                  <span className="font-semibold">{LAYER_INFO[k].label}</span>
                  <span id={`layer-hint-${k}`} className="sr-only">
                    {off ? 'Nothing to show yet' : LAYER_INFO[k].hint}
                  </span>
                </label>
              );
            })}
          </fieldset>
        ))}
      </div>
    </details>
  );
}
