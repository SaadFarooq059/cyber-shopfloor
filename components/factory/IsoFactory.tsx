'use client';

import { useMemo } from 'react';
import type { Company } from '@/lib/schema/company';
import type { AssetCategory } from '@/lib/schema/common';
import type { AssetStatus } from '@/lib/engine/progress';
import { buildLayout, type Rect } from '@/lib/factory/layout';
import { PALETTE, ROLE_GREYS, STATE_COLOURS, STATE_MARK } from './palette';

/**
 * A still, isometric "3D" illustration of any company model, drawn as SVG from the same layout the 3D
 * factory uses. Light enough for the landing page (no three.js), and it adapts to the selected company.
 */
const COS = Math.cos(Math.PI / 6);
const SIN = 0.5;
const iso = (x: number, y: number, z: number): [number, number] => [(x - z) * COS, (x + z) * SIN - y];
const pts = (list: [number, number][]) => list.map(([a, b]) => `${a.toFixed(2)},${b.toFixed(2)}`).join(' ');

// Machines are black / dark grey; heights tell categories apart. Status colours are kept for rings only;
// safety yellow is used for floor markings (zone boundary lines, hazard frames round OT machinery).
const CAT: Record<AssetCategory, { h: number; top: string; left: string; right: string }> = {
  IT: { h: 0.9, top: '#6b6b6b', left: '#4a4a4a', right: '#363636' },
  OT: { h: 1.5, top: '#4d4d4d', left: '#2e2e2e', right: '#1f1f1f' },
  Network: { h: 1.8, top: '#3d3d3d', left: '#262626', right: '#181818' },
  Mobile: { h: 0.6, top: '#7a7a7a', left: '#5c5c5c', right: '#454545' },
  Cloud: { h: 0.8, top: '#9a9a9a', left: '#7a7a7a', right: '#606060' },
  IoT: { h: 1.2, top: '#5c5c5c', left: '#404040', right: '#2b2b2b' },
};

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${c(n >> 16)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`;
}

function Box({ x, z, w, d, y = 0, h, top, left, right, stroke }: { x: number; z: number; w: number; d: number; y?: number; h: number; top: string; left: string; right: string; stroke?: string }) {
  const t = y + h;
  return (
    <g stroke={stroke ?? 'var(--iso-edge)'} strokeWidth={0.05} strokeLinejoin="miter">
      <polygon points={pts([iso(x, y, z + d), iso(x + w, y, z + d), iso(x + w, t, z + d), iso(x, t, z + d)])} fill={left} />
      <polygon points={pts([iso(x + w, y, z), iso(x + w, y, z + d), iso(x + w, t, z + d), iso(x + w, t, z)])} fill={right} />
      <polygon points={pts([iso(x, t, z), iso(x + w, t, z), iso(x + w, t, z + d), iso(x, t, z + d)])} fill={top} />
    </g>
  );
}

export function IsoFactory({
  company,
  statuses,
  theme,
  className = '',
}: {
  company: Company;
  statuses?: Map<string, AssetStatus>;
  theme: 'light' | 'dark';
  className?: string;
}) {
  const layout = useMemo(() => buildLayout(company), [company]);
  const drawing = useMemo(() => {
    const items: { depth: number; el: React.ReactNode }[] = [];
    const all: [number, number][] = [];
    const add = (depth: number, el: React.ReactNode, corners: [number, number][]) => {
      items.push({ depth, el });
      all.push(...corners);
    };
    const corners = (r: Rect, y: number, h = 0): [number, number][] => [iso(r.x, y, r.z), iso(r.x + r.w, y, r.z), iso(r.x + r.w, y, r.z + r.d), iso(r.x, y, r.z + r.d), iso(r.x, y + h, r.z)];

    // Ground plate under the site
    const b = layout.bounds;
    const g = { x: b.x - 2, z: b.z - 2, w: b.w + 4, d: b.d + 4 };
    const P = PALETTE[theme];
    const groundTop = P.slab;
    add(-1e6, <Box key="ground" x={g.x} z={g.z} w={g.w} d={g.d} y={-0.6} h={0.6} top={groundTop} left={shade(groundTop, 0.85)} right={shade(groundTop, 0.72)} />, corners(g, -0.6, 0.6));

    for (const z of layout.zones) {
      const col = P.zone[z.type];
      const r = z.rect;
      const thick = z.kind === 'cloud' ? 0.35 : 0.3;
      const base = (r.x + r.w / 2 + r.z + r.d / 2) * 10;
      if (z.kind === 'cloud') {
        const [cx, cy] = iso(r.x + r.w / 2, 0, r.z + r.d / 2);
        const [tx, ty] = iso(r.x + r.w / 2, z.elevation, r.z + r.d / 2);
        add(5e5 + base, <line key={`${z.zoneId}-tether`} x1={cx} y1={cy} x2={tx} y2={ty} stroke={P.post} strokeWidth={0.08} strokeDasharray="0.3 0.25" />, []);
      }
      const depth = z.kind === 'cloud' ? 6e5 + base : base;
      add(depth, <Box key={z.zoneId} x={r.x} z={r.z} w={r.w} d={r.d} y={z.elevation - thick} h={thick} top={col} left={shade(col, 0.82)} right={shade(col, 0.7)} />, corners(r, z.elevation - thick, thick));
      if (z.kind === 'floor') {
        // Cut-away walls: tall at the back, none at the front, so the inside is visible.
        const wall = P.wall;
        add(depth + 0.1, <Box key={`${z.zoneId}-wb`} x={r.x} z={r.z} w={r.w} d={0.18} h={1.6} top={shade(wall, 1.08)} left={wall} right={shade(wall, 0.8)} />, []);
        add(depth + 0.2, <Box key={`${z.zoneId}-wl`} x={r.x} z={r.z} w={0.18} d={r.d} h={1.6} top={shade(wall, 1.08)} left={wall} right={shade(wall, 0.8)} />, []);
        // Painted safety-yellow boundary line just inside the area
        const i = 0.35;
        const e = z.elevation;
        add(
          depth + 0.05,
          <polygon key={`${z.zoneId}-line`} points={pts([iso(r.x + i, e, r.z + i), iso(r.x + r.w - i, e, r.z + i), iso(r.x + r.w - i, e, r.z + r.d - i), iso(r.x + i, e, r.z + r.d - i)])} fill="none" stroke={P.walkway} strokeWidth={0.12} />,
          [],
        );
      }
    }

    for (const a of layout.assets) {
      const c = CAT[a.category];
      const [x, y, z] = a.position;
      const s = 0.55;
      const depth = (x + z) * 10 + (y > 0 ? 6e5 : 1e3);
      const st = statuses?.get(a.assetId);
      if (st) {
        const [ex, ey] = iso(x, y, z);
        add(depth - 0.5, <ellipse key={`${a.assetId}-ring`} cx={ex} cy={ey} rx={1.25} ry={0.62} fill="none" stroke={STATE_COLOURS[st.state]} strokeWidth={0.18} />, []);
      }
      if (a.category === 'OT' && y === 0) {
        // Hazard frame on the floor round OT machinery: yellow band with a black dashed overlay reads as stripes
        const f = 1.2;
        const ring = pts([iso(x - f, 0, z - f), iso(x + f, 0, z - f), iso(x + f, 0, z + f), iso(x - f, 0, z + f)]);
        add(
          depth - 0.6,
          <g key={`${a.assetId}-hazard`}>
            <polygon points={ring} fill="none" stroke={P.hazard[0]} strokeWidth={0.22} />
            <polygon points={ring} fill="none" stroke={P.hazard[1]} strokeWidth={0.22} strokeDasharray="0.25 0.25" />
          </g>,
          [],
        );
      }
      add(depth, <Box key={a.assetId} x={x - s} z={z - s} w={s * 2} d={s * 2} y={y} h={c.h} top={c.top} left={c.left} right={c.right} />, []);
      if (st) {
        // The status shape as well as the ring colour (never colour alone).
        const [mx, my] = iso(x, y + c.h + 0.75, z);
        add(
          depth + 0.5,
          <g key={`${a.assetId}-mark`}>
            <circle cx={mx} cy={my - 0.18} r={0.48} fill="#ffffff" stroke={STATE_COLOURS[st.state]} strokeWidth={0.12} />
            <text x={mx} y={my} fontSize={0.6} fontWeight={700} textAnchor="middle" fill="#111111">
              {STATE_MARK[st.state]}
            </text>
          </g>,
          [],
        );
      }
    }

    for (const p of layout.people) {
      const person = company.people.find((x) => x.id === p.personId);
      const [x, y, z] = p.position;
      const [px, py] = iso(x, y, z);
      const col = person ? ROLE_GREYS[person.role] : '#9e9e9e';
      add(
        (x + z) * 10 + 1e3 + 0.3,
        <g key={p.personId}>
          <rect x={px - 0.22} y={py - 1.05} width={0.44} height={0.9} fill={col} stroke="var(--iso-edge)" strokeWidth={0.05} />
          <circle cx={px} cy={py - 1.28} r={0.22} fill="#c4c4c4" stroke="var(--iso-edge)" strokeWidth={0.05} />
        </g>,
        [],
      );
    }

    for (const s of layout.suppliers) {
      const [x, , z] = s.position;
      add((x + z) * 10 + 1e3, <Box key={s.supplierId} x={x - 0.6} z={z - 1.1} w={1.2} d={2.2} h={1.1} top="#e6e6e6" left="#c4c4c4" right="#9a9a9a" />, corners({ x: x - 0.6, z: z - 1.1, w: 1.2, d: 2.2 }, 0, 1.1));
    }

    items.sort((p, q) => p.depth - q.depth);
    const xs = all.map((p) => p[0]);
    const ys = all.map((p) => p[1]);
    const pad = 1.5;
    const minX = Math.min(...xs) - pad;
    const minY = Math.min(...ys) - pad - 3;
    const vb = `${minX.toFixed(1)} ${minY.toFixed(1)} ${(Math.max(...xs) - minX + pad).toFixed(1)} ${(Math.max(...ys) - minY + pad).toFixed(1)}`;
    return { vb, items };
  }, [layout, company, statuses, theme]);

  return (
    <svg viewBox={drawing.vb} className={className} style={{ ['--iso-edge' as string]: PALETTE[theme].edge }} role="img" aria-label={`Illustration of the ${company.name} site: ${company.zones.map((z) => z.name).join(', ')}.`}>
      {drawing.items.map((i) => i.el)}
    </svg>
  );
}
