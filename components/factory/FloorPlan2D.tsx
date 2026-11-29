'use client';

import type { Company } from '@/lib/schema/company';
import type { AssetStatus } from '@/lib/engine/progress';
import type { FactoryLayout } from '@/lib/factory/layout';
import { PALETTE, ROLE_GREYS, STATE_COLOURS, STATE_MARK } from './palette';
import type { Selection } from './types';

const CAT_SHORT = { IT: 'IT', OT: 'OT', Network: 'Net', Mobile: 'Mob', Cloud: 'Cld', IoT: 'IoT' } as const;

/** Shrinks a label's font size (in world units) so it fits the width, using an average glyph width. */
function fitFont(text: string, width: number, max: number): number {
  return Math.max(0.55, Math.min(max, width / (text.length * 0.56)));
}

/**
 * 2D floor plan (SPEC §16): shown when WebGL isn't available or the learner picks "Simple view".
 * Uses the same layout as the 3D view. It's a picture for mouse and touch users; keyboard and
 * screen-reader users use the side list, which mirrors everything here.
 */
export function FloorPlan2D({
  company,
  layout,
  statuses,
  selection,
  onSelect,
  theme,
}: {
  company: Company;
  layout: FactoryLayout;
  statuses: Map<string, AssetStatus>;
  selection: Selection | null;
  onSelect: (s: Selection | null) => void;
  theme: 'light' | 'dark';
}) {
  const pad = 2;
  const b = layout.bounds;
  const minX = Math.min(b.x, ...layout.zones.map((z) => z.rect.x)) - pad - 6; // room for supplier names
  const minZ = Math.min(b.z, ...layout.zones.map((z) => z.rect.z)) - pad;
  const maxX = Math.max(b.x + b.w, ...layout.zones.map((z) => z.rect.x + z.rect.w)) + pad;
  const maxZ = Math.max(b.z + b.d, ...layout.zones.map((z) => z.rect.z + z.rect.d)) + pad;
  const P = PALETTE[theme];
  const fg = theme === 'dark' ? '#ffffff' : '#111111';
  const bg = theme === 'dark' ? '#1a1a1a' : '#ffffff';
  const sel = (kind: Selection['kind'], id: string) => selection?.kind === kind && selection.id === id;
  const assetsById = new Map(company.assets.map((a) => [a.id, a]));
  const selectedSupplier = selection?.kind === 'supplier' ? selection.id : null;

  return (
    <div className="h-full w-full overflow-auto">
      <svg
        viewBox={`${minX} ${minZ} ${maxX - minX} ${maxZ - minZ}`}
        className="h-full min-h-[360px] w-full min-w-[600px]"
        role="img"
        aria-label={`Floor plan of ${company.name}. Use the list beside it to explore with a keyboard or screen reader.`}
        onClick={() => onSelect(null)}
      >
        <defs>
          <pattern id="hazard2d" width="0.8" height="0.8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="0.8" height="0.8" fill={P.hazard[0]} />
            <rect width="0.4" height="0.8" fill={P.hazard[1]} />
          </pattern>
        </defs>
        <rect x={minX} y={minZ} width={maxX - minX} height={maxZ - minZ} fill={P.bg} />
        {layout.zones.map((z) => (
          <g key={z.zoneId} onClick={(e) => (e.stopPropagation(), onSelect({ kind: 'zone', id: z.zoneId }))} className="cursor-pointer">
            <rect
              x={z.rect.x}
              y={z.rect.z}
              width={z.rect.w}
              height={z.rect.d}
              fill={P.zone[z.type]}
              stroke={fg}
              strokeWidth={sel('zone', z.zoneId) ? 0.35 : 0.12}
              strokeDasharray={z.kind === 'cloud' ? '0.8 0.5' : undefined}
            />
            {z.kind === 'floor' && (
              // Painted safety-yellow boundary line, as on the shop floor
              <rect x={z.rect.x + 0.3} y={z.rect.z + 0.3} width={z.rect.w - 0.6} height={z.rect.d - 0.6} fill="none" stroke={P.walkway} strokeWidth={0.14} pointerEvents="none" />
            )}
            <text x={z.rect.x + 0.5} y={z.rect.z + 1.3} fontSize={fitFont(z.name, z.rect.w - 1, 1.05)} fontWeight={700} fill={fg} fontStretch="condensed">
              {String(layout.zones.indexOf(z) + 1).padStart(2, '0')} {z.name.toUpperCase()}
            </text>
            {z.kind === 'cloud' && (
              <text x={z.rect.x + 0.5} y={z.rect.z + 2.3} fontSize={fitFont('(cloud, above the site)', z.rect.w - 1, 0.75)} fill={fg}>
                (cloud, above the site)
              </text>
            )}
          </g>
        ))}

        {/* Supplier links first so markers sit on top */}
        {layout.suppliers.map((s) => {
          const supplier = company.suppliers.find((x) => x.id === s.supplierId);
          return s.links.map((l) => (
            <line
              key={`${s.supplierId}-${l.assetId}`}
              x1={s.position[0] + 1.2}
              y1={s.position[2]}
              x2={l.to[0]}
              y2={l.to[2]}
              stroke={selectedSupplier === s.supplierId ? P.select : P.link}
              strokeWidth={selectedSupplier === s.supplierId ? 0.3 : 0.12}
              data-access={supplier?.access}
              strokeDasharray="0.6 0.4"
              opacity={!selectedSupplier || selectedSupplier === s.supplierId ? 0.9 : 0.25}
            />
          ));
        })}

        {layout.assets.map((a) => {
          const st = statuses.get(a.assetId);
          const s = sel('asset', a.assetId);
          const [x, , z] = a.position;
          return (
            <g key={a.assetId} onClick={(e) => (e.stopPropagation(), onSelect({ kind: 'asset', id: a.assetId }))} className="cursor-pointer">
              {a.category === 'OT' && <rect x={x - 1.45} y={z - 1.25} width={2.9} height={2.5} fill="none" stroke="url(#hazard2d)" strokeWidth={0.3} />}
              {st && <circle cx={x} cy={z} r={1.0} fill="none" stroke={STATE_COLOURS[st.state]} strokeWidth={0.3} />}
              <rect x={x - 0.8} y={z - 0.6} width={1.6} height={1.2} fill={bg} stroke={fg} strokeWidth={s ? 0.3 : 0.1} />
              <text x={x} y={z + 0.3} fontSize={0.75} textAnchor="middle" fontWeight={700} fill={fg}>
                {CAT_SHORT[a.category]}
              </text>
              {st && (
                <text x={x} y={z + 1.9} fontSize={0.7} textAnchor="middle" fontWeight={700} fill={fg}>
                  {STATE_MARK[st.state]} {st.label}
                </text>
              )}
              {s && (
                <text x={x} y={z - 1.0} fontSize={0.75} textAnchor="middle" fontWeight={700} fill={fg}>
                  {assetsById.get(a.assetId)?.name}
                </text>
              )}
            </g>
          );
        })}

        {layout.people.map((p) => {
          const person = company.people.find((x) => x.id === p.personId);
          return (
            <circle
              key={p.personId}
              cx={p.position[0]}
              cy={p.position[2]}
              r={0.45}
              fill={person ? ROLE_GREYS[person.role] : '#9e9e9e'}
              stroke={fg}
              strokeWidth={sel('person', p.personId) ? 0.3 : 0.08}
              className="cursor-pointer"
              onClick={(e) => (e.stopPropagation(), onSelect({ kind: 'person', id: p.personId }))}
            />
          );
        })}

        {layout.suppliers.map((s) => {
          const supplier = company.suppliers.find((x) => x.id === s.supplierId);
          return (
            <g key={s.supplierId} onClick={(e) => (e.stopPropagation(), onSelect({ kind: 'supplier', id: s.supplierId }))} className="cursor-pointer">
              <rect
                x={s.position[0] - 1.2}
                y={s.position[2] - 0.7}
                width={2.4}
                height={1.4}
                fill={bg}
                stroke={fg}
                strokeWidth={sel('supplier', s.supplierId) ? 0.3 : 0.1}
              />
              <text x={s.position[0]} y={s.position[2] + 0.3} fontSize={0.7} textAnchor="middle" fontWeight={700} fill={fg}>
                Van
              </text>
              <text x={s.position[0]} y={s.position[2] + 1.6} fontSize={0.7} textAnchor="middle" fill={fg}>
                {supplier?.name.replace(/\s*\(fictional\)$/i, '')}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
