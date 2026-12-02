import { DoorOpen, Globe, Truck } from 'lucide-react';
import type { Layers } from '@/lib/factory/layers';
import { CATEGORY_SHORT } from '@/lib/factory/routing';
import { ASSET_CATEGORIES } from '@/lib/schema/keys';
import { CATEGORY_ICON } from './icons';

const STATUS = [
  { mark: '▲', label: 'Alarm: compromised', cls: 'text-bad' },
  { mark: '◆', label: 'Warning: at risk', cls: 'text-warn-strong' },
  { mark: '✓', label: 'Verified: fixed or protected', cls: 'text-ok-strong' },
];

/** What every symbol on the factory means, for the view and layers in use. */
export function Legend({ view = '3d', layers, hazard = true, suppliers = true }: { view?: '3d' | '2d'; layers?: Layers; hazard?: boolean; suppliers?: boolean }) {
  const on = (k: keyof Layers) => !layers || layers[k];
  const item = 'flex items-center gap-1.5';
  return (
    <div className="mt-2 text-sm" data-testid="factory-legend">
      <h2 className="sr-only">Legend</h2>
      <ul className="flex flex-wrap gap-x-5 gap-y-1" aria-label="Legend: status">
        {STATUS.map(({ mark, label, cls }) => (
          <li key={label} className={item}>
            <span aria-hidden="true" className={`mono font-bold ${cls}`}>
              {mark}
            </span>
            {label}
          </li>
        ))}
        <li className="text-muted">No marker: normal</li>
        {hazard && (
          <li className={`${item} text-muted`}>
            <span className="inline-block h-2.5 w-6 border border-fg bg-[repeating-linear-gradient(-45deg,var(--brand)_0_4px,#111111_4px_8px)]" aria-hidden="true" />
            Hazard markings: machinery (OT)
          </li>
        )}
      </ul>
      {view === '2d' && (
        <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-muted" aria-label="Legend: symbols">
          {on('devices') &&
            ASSET_CATEGORIES.map((c) => {
              const Icon = CATEGORY_ICON[c];
              return (
                <li key={c} className={item}>
                  <span className="inline-flex items-center border border-fg px-1 text-fg" aria-hidden="true">
                    <Icon size={13} strokeWidth={2.4} />
                  </span>
                  {CATEGORY_SHORT[c]}
                </li>
              );
            })}
          {on('people') && (
            <li className={item}>
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-fg bg-[#9e9e9e] text-[8px] font-bold text-[#111111]" aria-hidden="true">
                AB
              </span>
              Person (initials; name on hover or focus)
            </li>
          )}
          {suppliers && (
            <li className={item}>
              <Truck size={14} aria-hidden="true" /> Supplier van
            </li>
          )}
          <li className={item}>
            <DoorOpen size={14} aria-hidden="true" /> Site entrance
          </li>
          <li className={item}>
            <Globe size={14} aria-hidden="true" /> Internet
          </li>
        </ul>
      )}
      <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-muted" aria-label="Legend: connections">
        <li className={item}>
          <span className="inline-block w-6 border-t-2 border-border-strong" aria-hidden="true" /> Network cable
        </li>
        {suppliers && (
          <li className={item}>
            <span className="inline-block w-6 border-t-2 border-dashed border-border-strong" aria-hidden="true" /> Supplier access
          </li>
        )}
        <li className={item}>
          <span className="inline-block w-6 border-t-2 border-dotted border-fg" aria-hidden="true" /> Data flow
        </li>
        <li>Connections show when their layer is on, or for whatever you select.</li>
      </ul>
      {layers && (layers.scope || layers.findings || layers.sample || layers.ce) && (
        <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-muted" aria-label="Legend: module layers">
          {layers.scope && <li>■ In scope · □ Out of scope · ? Check scope (B1)</li>}
          {layers.findings && <li>◆ Open findings (B2)</li>}
          {layers.sample && <li>◎ Sampled by the CE+ assessor (C)</li>}
          {layers.ce && <li>CE controls: FW Firewalls · SC Secure configuration · SU Updates · UA User access · MP Malware. ✓ Met · ▲ Gap · ○ Not checked · ? Check with an adviser · – Not applicable</li>}
        </ul>
      )}
    </div>
  );
}
