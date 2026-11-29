'use client';

import type { Company } from '@/lib/schema/company';
import type { AssetStatus } from '@/lib/engine/progress';
import type { AvailableScenario } from '@/components/providers/ContentProvider';
import { StateBadge } from '@/components/ui/StateBadge';
import { ROLE_LABELS } from '@/components/scenario/labels';
import { CATEGORY_LABELS } from './labels';
import type { Selection } from './types';

const CAT_CODE = { IT: 'IT', OT: 'OT', Network: 'NET', Mobile: 'MOB', Cloud: 'CLD', IoT: 'IOT' } as const;

/**
 * Keyboard-operable list that mirrors everything in the 3D view and floor plan (SPEC §16):
 * areas, devices and systems with their state, people and suppliers.
 */
export function SideList({
  company,
  statuses,
  selection,
  onSelect,
  scenarios,
}: {
  company: Company;
  statuses: Map<string, AssetStatus>;
  selection: Selection | null;
  onSelect: (s: Selection) => void;
  scenarios: AvailableScenario[];
}) {
  const isSel = (kind: Selection['kind'], id: string) => selection?.kind === kind && selection.id === id;
  const item = 'flex w-full items-start gap-2.5 px-2 py-1.5 text-left hover:bg-surface-2';
  const selCls = 'bg-primary text-primary-fg hover:bg-primary';

  return (
    <nav aria-label="Factory contents" className="border border-border bg-surface" data-testid="factory-list">
      <h2 className="eyebrow panel-h">Areas</h2>
      <ul className="space-y-3 p-2">
        {company.zones.map((z, zi) => {
          const assets = company.assets.filter((a) => a.zoneId === z.id);
          const people = company.people.filter((p) => p.zoneId === z.id);
          const here = scenarios.filter((s) => s.scenario.zoneType === z.type && company.zones.find((x) => x.type === z.type)?.id === z.id);
          return (
            <li key={z.id}>
              <button type="button" className={`${item} font-bold ${isSel('zone', z.id) ? selCls : ''}`} aria-pressed={isSel('zone', z.id)} onClick={() => onSelect({ kind: 'zone', id: z.id })}>
                <span className="mono mt-0.5 text-xs font-semibold opacity-80" aria-hidden="true">{String(zi + 1).padStart(2, '0')}</span>
                <span className="min-w-0">
                {z.name}
                <span className="block text-sm font-normal opacity-90">
                  {assets.length} device{assets.length === 1 ? '' : 's'} or system{assets.length === 1 ? '' : 's'} · {people.length} {people.length === 1 ? 'person' : 'people'}
                  {here.length > 0 && ` · ${here.length} scenario${here.length === 1 ? '' : 's'}`}
                </span>
                </span>
              </button>
              {(assets.length > 0 || people.length > 0) && (
                <ul className="ml-3 mt-1 space-y-0.5 border-l border-border-strong pl-2" aria-label={`In ${z.name}`}>
                  {assets.map((a) => {
                    const st = statuses.get(a.id);
                    return (
                      <li key={a.id}>
                        <button type="button" className={`${item} ${isSel('asset', a.id) ? selCls : ''}`} aria-pressed={isSel('asset', a.id)} onClick={() => onSelect({ kind: 'asset', id: a.id })}>
                          <span className="mono mt-0.5 w-8 shrink-0 text-[0.7rem] font-semibold opacity-80" aria-hidden="true">{CAT_CODE[a.category]}</span>
                          <span className="min-w-0">
                          <span className="block">{a.name}</span>
                          <span className="flex flex-wrap items-center gap-2 text-sm">
                            <span>{CATEGORY_LABELS[a.category]}</span>
                            {st && <StateBadge state={st.state} label={st.label} />}
                          </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                  {people.map((p) => {
                    return (
                    <li key={p.id}>
                      <button type="button" className={`${item} ${isSel('person', p.id) ? selCls : ''}`} aria-pressed={isSel('person', p.id)} onClick={() => onSelect({ kind: 'person', id: p.id })}>
                        <span className="mono mt-0.5 w-8 shrink-0 text-[0.7rem] font-semibold opacity-80" aria-hidden="true">PER</span>
                        <span className="min-w-0">
                          {p.name}
                          <span className="block text-sm">
                            {p.jobTitle} · {ROLE_LABELS[p.role]}
                          </span>
                        </span>
                      </button>
                    </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      <h2 className="eyebrow panel-h border-t">Suppliers</h2>
      <ul className="space-y-1 p-2">
        {company.suppliers.map((s) => (
          <li key={s.id}>
            <button type="button" className={`${item} ${isSel('supplier', s.id) ? selCls : ''}`} aria-pressed={isSel('supplier', s.id)} onClick={() => onSelect({ kind: 'supplier', id: s.id })}>
              <span className="mono mt-0.5 w-8 shrink-0 text-[0.7rem] font-semibold opacity-80" aria-hidden="true">SUP</span>
              <span className="min-w-0">
                {s.name}
                <span className="block text-sm">
                  {s.service} · {s.assetIds.length ? `accesses ${s.assetIds.length} system${s.assetIds.length === 1 ? '' : 's'}` : 'no system access'}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
