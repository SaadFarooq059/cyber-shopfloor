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
      <div role="group" aria-label="Layers" className="grid gap-x-4 gap-y-2 p-3 sm:grid-cols-3">
        {GROUPS.map((g) => (
          <fieldset key={g.id} className="min-w-0">
            <legend className="mono mb-1 text-[0.7rem] font-semibold uppercase tracking-wider text-muted">{g.title}</legend>
            <ul className="space-y-0.5">
              {LAYER_KEYS.filter((k) => LAYER_INFO[k].group === g.id).map((k) => {
                const off = available?.[k] === false;
                return (
                  <li key={k}>
                    <label className={`choice flex min-h-9 items-start gap-2 ${off ? 'opacity-60' : 'cursor-pointer'}`} title={LAYER_INFO[k].hint}>
                      <input
                        type="checkbox"
                        className="mt-1 h-5 w-5 shrink-0 accent-[var(--brand)]"
                        checked={layers[k]}
                        disabled={off}
                        onChange={(e) => onChange({ ...layers, [k]: e.target.checked })}
                        aria-describedby={`layer-hint-${k}`}
                      />
                      <span className="min-w-0 text-sm leading-tight">
                        <span className="font-semibold">{LAYER_INFO[k].label}</span>
                        <span id={`layer-hint-${k}`} className="block text-xs text-muted">
                          {off ? 'Nothing to show yet' : LAYER_INFO[k].hint}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        ))}
      </div>
    </details>
  );
}
