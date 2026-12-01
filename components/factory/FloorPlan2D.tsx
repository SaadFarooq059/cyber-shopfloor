'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { DoorOpen, Globe, House, Laptop, Truck, type LucideIcon } from 'lucide-react';
import type { Company } from '@/lib/schema/company';
import type { AssetStatus } from '@/lib/engine/progress';
import type { FactoryLayout, Rect } from '@/lib/factory/layout';
import { BADGE_FONT, BADGE_ICON, CATEGORY_SHORT, roundedPath, textWidth, vanBox, zoneTitle, type Route, type RoutingResult } from '@/lib/factory/routing';
import { connectionVisibility, type Layers } from '@/lib/factory/layers';
import { initials, RISK_TEXT, SCOPE_TEXT, type AssetOverlay, type ZoneRisk } from '@/lib/factory/overlays';
import { badgeLine, type CeBadge } from '@/lib/ce/status';
import { placeLabels, type LabelRequest } from '@/lib/factory/labels2d';
import { CLOUD_COLOURS, PALETTE, ROLE_GREYS, STATE_COLOURS, STATE_MARK } from './palette';
import { planBox, planPoint, wrapLabel } from '@/lib/factory/cloud';
import type { Selection } from './types';
import { CATEGORY_ICON, SERVICE_ICON } from './icons';


const clean = (s: string) => s.replace(/\s*\(fictional\)$/i, '');
const LABEL_FONT = 0.55;
const LINE_H = 0.78;
/** Text on the cloud's service tiles (two short lines at most; the full name is on hover, focus and in the list). */
const TILE_FONT = 0.42;

export type FloorPlanProps = {
  company: Company;
  layout: FactoryLayout;
  routing: RoutingResult;
  statuses: Map<string, AssetStatus>;
  selection: Selection | null;
  onSelect: (s: Selection | null) => void;
  theme: 'light' | 'dark';
  layers: Layers;
  overlays: Map<string, AssetOverlay>;
  /** Risk tint per area (risk overlay); undefined = off. */
  risk?: Map<string, ZoneRisk>;
  /** Ids involved in an effect that is playing: their connections show whatever the layers say. */
  activeIds?: Set<string>;
  /** Cyber Essentials control badges per device (the selected device, or every device with the CE controls layer). */
  ceBadges?: Map<string, CeBadge[]>;
};

/**
 * 2D floor plan (SPEC §16): the same layout and cable routes as the 3D view, drawn as a plan. Layers decide what's
 * shown; connections for the selection (or a playing effect) always show. Devices, people and vans can be focused
 * with the keyboard; the side list mirrors everything for screen-reader users.
 */
export function FloorPlan2D({ company, layout, routing, statuses, selection, onSelect, theme, layers, overlays, risk, activeIds, ceBadges }: FloorPlanProps) {
  const P = PALETTE[theme];
  const fg = theme === 'dark' ? '#ffffff' : '#111111';
  const bg = theme === 'dark' ? '#1a1a1a' : '#ffffff';
  const muted = theme === 'dark' ? '#b3b3b3' : '#4d4d4d';
  const C = CLOUD_COLOURS[theme];
  const cloud = layout.cloud;
  const cloudPath = useMemo(() => (cloud ? `M${cloud.plan.shape.outline.map(([x, y]) => planPoint(cloud.plan.place, x, y).map((n) => n.toFixed(2)).join(',')).join(' L')} Z` : ''), [cloud]);
  const tileOf = useMemo(() => new Map((cloud?.plan.shape.tiles ?? []).map((t) => [t.assetId, t])), [cloud]);
  // Keyboard focus and mouse hover are kept apart, so a mouse leaving something never clears keyboard focus.
  const [kbFocus, setKbFocus] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  // Narrow screens scroll the plan sideways: start with the building in view, not the empty edge.
  useEffect(() => {
    const el = scroller.current;
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = (el.scrollWidth - el.clientWidth) * 0.6;
  }, []);
  const [hover, setHover] = useState<string | null>(null);
  const isFocus = (id: string) => kbFocus === id || hover === id;

  const assetsById = useMemo(() => new Map(company.assets.map((a) => [a.id, a])), [company]);
  const zoneOfAsset = useMemo(() => new Map(company.assets.map((a) => [a.id, a.zoneId])), [company]);
  const isSel = (kind: Selection['kind'], id: string) => selection?.kind === kind && selection.id === id;
  const selectedZone = selection?.kind === 'zone' ? selection.id : null;

  const touches = (r: Route) => {
    if (!selection) return false;
    if (selection.kind === 'asset' || selection.kind === 'supplier') return r.ids.includes(selection.id);
    if (selection.kind === 'zone') return [r.from, r.to].some((id) => zoneOfAsset.get(id) === selection.id);
    return false;
  };
  const layerOf = (r: Route): boolean => (r.kind === 'supplier' ? layers.suppliers : r.kind === 'dataflow' ? layers.dataflows : layers.network);
  // An effect lights a cable only when every end of it is involved (the internet counts as involved).
  const inEffect = (r: Route) => !!activeIds && activeIds.size > 0 && r.ids.every((id) => id === 'internet' || activeIds.has(id));
  const routeVis = (r: Route) => connectionVisibility(layerOf(r), touches(r), selection !== null, inEffect(r));

  // View box: the site plus room for the vans, the internet marker and labels.
  const pad = 2;
  const b = layout.bounds;
  const minX = Math.min(b.x, routing.internet[0] - 3) - pad - 4;
  const minZ = Math.min(b.z, routing.internet[1] - 1.5) - pad;
  const maxX = b.x + b.w + pad;
  const maxZ = b.z + b.d + pad + 1.5;
  const view: Rect = { x: minX, z: minZ, w: maxX - minX, d: maxZ - minZ };

  const showDevices = layers.devices || selection?.kind === 'asset';
  // Vans are always drawn; their names follow the Suppliers layer, a selection or a visible access line.
  const supplierNamed = (id: string) => layers.suppliers || isSel('supplier', id) || routing.routes.some((r) => r.kind === 'supplier' && r.ids.includes(id) && routeVis(r) !== 'hidden');

  // Labels under each device (status and module chips), supplier names, and the focused/selected thing's name.
  const labels = useMemo(() => {
    const req: (LabelRequest & { lines: { text: string; tone?: 'bad' | 'warn' | 'ok' | 'ink' }[] })[] = [];
    if (showDevices) {
      for (const a of layout.assets) {
        const lines: { text: string; tone?: 'bad' | 'warn' | 'ok' | 'ink' }[] = [];
        const st = statuses.get(a.assetId);
        const ov = overlays.get(a.assetId);
        const named = isSel('asset', a.assetId) || isFocus(a.assetId);
        if (named) lines.push({ text: clean(assetsById.get(a.assetId)?.name ?? ''), tone: 'ink' });
        if (st) lines.push({ text: `${STATE_MARK[st.state]} ${st.label}`, tone: st.state === 'compromised' ? 'bad' : st.state === 'atRisk' ? 'warn' : 'ok' });
        if (layers.scope && ov?.scope) lines.push({ text: `${SCOPE_TEXT[ov.scope].mark} ${SCOPE_TEXT[ov.scope].text}`, tone: ov.scope === 'advice' ? 'warn' : 'ink' });
        if (layers.findings && ov && ov.openFindings.length) lines.push({ text: `◆ ${ov.openFindings.length} open finding${ov.openFindings.length === 1 ? '' : 's'}`, tone: 'warn' });
        if (layers.sample && ov && ov.sampled) lines.push({ text: `◎ Sampled${ov.sampled > 1 ? ` ×${ov.sampled}` : ''}`, tone: 'ink' });
        const ce = ceBadges?.get(a.assetId);
        if (ce && (layers.ce || isSel('asset', a.assetId))) lines.push({ text: badgeLine(ce), tone: ce.some((b) => b.tone === 'warn') ? 'warn' : 'ink' });
        if (!lines.length) continue;
        const w = Math.max(...lines.map((l) => textWidth(l.text, LABEL_FONT))) + 0.4;
        req.push({ id: `a:${a.assetId}`, anchor: routing.badges.get(a.assetId)!.box, w, h: lines.length * LINE_H + 0.15, priority: named ? 3 : st?.state === 'compromised' ? 2 : 1, lines });
      }
    }
    for (const s of layout.suppliers) {
      if (!supplierNamed(s.supplierId)) continue;
      const name = clean(company.suppliers.find((x) => x.id === s.supplierId)?.name ?? '');
      req.push({ id: `s:${s.supplierId}`, anchor: vanBox(s.position), w: textWidth(name, LABEL_FONT) + 0.4, h: LINE_H + 0.15, priority: isSel('supplier', s.supplierId) ? 3 : 0, lines: [{ text: name, tone: 'ink' }] });
    }
    if (layers.people) {
      for (const p of layout.people) {
        if (!(isSel('person', p.personId) || isFocus(p.personId))) continue;
        const person = company.people.find((x) => x.id === p.personId);
        const text = person ? `${person.name} · ${person.jobTitle}` : '';
        req.push({ id: `p:${p.personId}`, anchor: { x: p.position[0] - 0.6, z: p.position[2] - 0.6, w: 1.2, d: 1.2 }, w: textWidth(text, LABEL_FONT) + 0.4, h: LINE_H + 0.15, priority: 4, lines: [{ text, tone: 'ink' }] });
      }
    }
    const blockers: Rect[] = [
      ...(layers.areas ? layout.zones.map((z, i) => zoneTitle(z, i).box) : []),
      ...(showDevices ? layout.assets.map((a) => routing.badges.get(a.assetId)!.box) : []),
      ...layout.suppliers.map((s) => vanBox(s.position)),
    ];
    const placed = new Map(placeLabels(req, blockers, view).map((p) => [p.id, p]));
    return req.map((r) => ({ ...r, box: placed.get(r.id)!.box, leader: placed.get(r.id)!.leader }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, statuses, overlays, layers, selection, kbFocus, hover, company, theme, ceBadges]);

  const tone = (t?: string) => (t === 'bad' ? STATE_COLOURS.compromised : t === 'warn' ? (theme === 'dark' ? '#ffa366' : '#a8410a') : t === 'ok' ? (theme === 'dark' ? '#86d68b' : '#1d5e21') : fg);
  const keySelect = (s: Selection) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(s);
    }
  };
  const visibleRoutes = routing.routes.map((r) => ({ r, vis: routeVis(r) })).filter((x) => x.vis !== 'hidden');
  const anyNetwork = visibleRoutes.some((x) => x.r.kind === 'internet' || x.r.kind === 'dataflow');
  const anySupplier = visibleRoutes.some((x) => x.r.kind === 'supplier');

  return (
    <div ref={scroller} className="h-full w-full overflow-auto" data-testid="floor-plan">
      <svg
        viewBox={`${view.x} ${view.z} ${view.w} ${view.d}`}
        className="h-full min-h-[360px] w-full min-w-[640px]"
        role="group"
        aria-label={`Floor plan of ${company.name}. Devices, people and vans can be selected; the list beside the plan has everything as text.`}
        onClick={() => onSelect(null)}
      >
        <defs>
          <pattern id="hazard2d" width="0.8" height="0.8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="0.8" height="0.8" fill={P.hazard[0]} />
            <rect width="0.4" height="0.8" fill={P.hazard[1]} />
          </pattern>
          <pattern id="risk-high" width="0.7" height="0.7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="0.7" height="0.7" fill={STATE_COLOURS.compromised} fillOpacity="0.1" />
            <rect width="0.14" height="0.7" fill={STATE_COLOURS.compromised} fillOpacity="0.4" />
          </pattern>
          <pattern id="risk-medium" width="0.9" height="0.9" patternUnits="userSpaceOnUse">
            <rect width="0.9" height="0.9" fill={STATE_COLOURS.atRisk} fillOpacity="0.08" />
            <circle cx="0.45" cy="0.45" r="0.12" fill={STATE_COLOURS.atRisk} fillOpacity="0.5" />
          </pattern>
          <pattern id="risk-low" width="1" height="1" patternUnits="userSpaceOnUse">
            <rect width="1" height="1" fill={STATE_COLOURS.fixed} fillOpacity="0.06" />
          </pattern>
        </defs>
        <rect x={view.x} y={view.z} width={view.w} height={view.d} fill={P.bg} />

        {/* Areas */}
        {layout.zones.map((z, i) => {
          const t = zoneTitle(z, i);
          const r = risk?.get(z.zoneId);
          const sel = selectedZone === z.zoneId;
          // The cloud zone is the cloud pictogram itself (no area outline), with its sign on the front edge.
          const pictogram = z.kind === 'cloud' && cloud?.zoneId === z.zoneId;
          if (pictogram && cloud) {
            const home = cloud.plan.shape.home;
            const hb = home ? planBox(cloud.plan.place, home.x, home.y, home.w, home.h) : null;
            const [l0, l1] = home ? home.link.map(([x, y]) => planPoint(cloud.plan.place, x, y)) : [];
            return (
              <g key={z.zoneId} data-zone={z.zoneId} data-cloud="" onClick={(e) => (e.stopPropagation(), onSelect({ kind: 'zone', id: z.zoneId }))} className="cursor-pointer">
                <rect x={z.rect.x} y={z.rect.z} width={z.rect.w} height={z.rect.d} fill="transparent" stroke={fg} strokeOpacity={sel ? 0.6 : 0.2} strokeWidth={sel ? 0.2 : 0.08} strokeDasharray="0.8 0.5" />
                <path d={cloudPath} fill={layers.areas ? C.body : 'none'} stroke={C.rim} strokeOpacity={layers.areas || sel ? 1 : 0.35} strokeWidth={sel ? 0.4 : 0.2} strokeLinejoin="round" />
                {r && r.level !== 'none' && <rect x={z.rect.x} y={z.rect.z} width={z.rect.w} height={z.rect.d} fill={`url(#risk-${r.level})`} pointerEvents="none" data-risk={r.level} />}
                {home && hb && (layers.devices || sel) && (
                  <g role="img" aria-label={`Home and mobile working: ${home.names.map(clean).join(', ')}`} data-home="">
                    {l0 && l1 && <line x1={l0[0]} y1={l0[1]} x2={l1[0]} y2={l1[1]} stroke={C.rim} strokeWidth={0.12} />}
                    <rect x={hb.x} y={hb.z} width={hb.w} height={hb.d} rx={0.12} fill={C.tileBg} stroke={C.tileBorder} strokeWidth={0.12} />
                    <House x={hb.x + hb.w / 2 - Math.min(0.8, hb.d * 0.5) / 2} y={hb.z + 0.12} width={Math.min(0.8, hb.d * 0.5)} height={Math.min(0.8, hb.d * 0.5)} color={C.tileInk} strokeWidth={2} aria-hidden="true" />
                    <Laptop x={hb.x + hb.w / 2 - Math.min(0.8, hb.d * 0.5) * 0.22} y={hb.z + 0.12 + Math.min(0.8, hb.d * 0.5) * 0.45} width={Math.min(0.8, hb.d * 0.5) * 0.44} height={Math.min(0.8, hb.d * 0.5) * 0.44} color={C.tileInk} strokeWidth={2.4} aria-hidden="true" />
                    {wrapLabel(home.label, TILE_FONT, hb.w - 0.2).map((line, li, all) => (
                      <text key={li} x={hb.x + hb.w / 2} y={hb.z + hb.d - 0.18 - (all.length - 1 - li) * 0.5} fontSize={TILE_FONT} fontWeight={700} textAnchor="middle" fill={C.tileInk}>
                        {line}
                      </text>
                    ))}
                  </g>
                )}
                {(layers.areas || sel) && (
                  <text x={t.box.x + 0.15} y={t.box.z + t.size * 1.02} fontSize={t.size} fontWeight={700} fill={fg} fontStretch="condensed">
                    {t.text}
                  </text>
                )}
                {r && r.level !== 'none' && (
                  <text x={z.rect.x + z.rect.w - 0.4} y={z.rect.z + z.rect.d - 0.45} fontSize={0.6} fontWeight={700} textAnchor="end" fill={tone(r.level === 'high' ? 'bad' : r.level === 'medium' ? 'warn' : 'ok')} paintOrder="stroke" stroke={bg} strokeWidth={0.25}>
                    {RISK_TEXT[r.level].mark} {RISK_TEXT[r.level].text}
                  </text>
                )}
              </g>
            );
          }
          return (
            <g key={z.zoneId} data-zone={z.zoneId} onClick={(e) => (e.stopPropagation(), onSelect({ kind: 'zone', id: z.zoneId }))} className="cursor-pointer">
              <rect
                x={z.rect.x}
                y={z.rect.z}
                width={z.rect.w}
                height={z.rect.d}
                fill={layers.areas ? P.zone[z.type] : 'none'}
                stroke={fg}
                strokeOpacity={layers.areas || sel ? 1 : 0.35}
                strokeWidth={sel ? 0.35 : 0.12}
                strokeDasharray={z.kind === 'cloud' ? '0.8 0.5' : undefined}
              />
              {r && r.level !== 'none' && <rect x={z.rect.x} y={z.rect.z} width={z.rect.w} height={z.rect.d} fill={`url(#risk-${r.level})`} pointerEvents="none" data-risk={r.level} />}
              {layers.areas && z.kind === 'floor' && (
                <rect x={z.rect.x + 0.3} y={z.rect.z + 0.3} width={z.rect.w - 0.6} height={z.rect.d - 0.6} fill="none" stroke={P.walkway} strokeWidth={0.14} pointerEvents="none" />
              )}
              {(layers.areas || sel) && (
                <>
                  <rect x={t.box.x} y={t.box.z} width={t.box.w} height={t.box.d} fill={layers.areas ? P.zone[z.type] : bg} />
                  <text x={t.box.x + 0.15} y={t.box.z + t.size * 1.02} fontSize={t.size} fontWeight={700} fill={fg} fontStretch="condensed">
                    {t.text}
                  </text>
                  {t.subtitle && (
                    <text x={t.box.x + 0.15} y={t.box.z + t.size * 1.02 + 0.75} fontSize={0.55} fill={muted}>
                      {t.subtitle}
                    </text>
                  )}
                </>
              )}
              {r && r.level !== 'none' && (
                <text x={z.rect.x + z.rect.w - 0.4} y={z.rect.z + z.rect.d - 0.45} fontSize={0.6} fontWeight={700} textAnchor="end" fill={tone(r.level === 'high' ? 'bad' : r.level === 'medium' ? 'warn' : 'ok')} paintOrder="stroke" stroke={bg} strokeWidth={0.25}>
                  {RISK_TEXT[r.level].mark} {RISK_TEXT[r.level].text}
                </text>
              )}
            </g>
          );
        })}

        {/* Connections: routed along the corridors, drawn under everything else */}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
          {visibleRoutes.map(({ r, vis }) => {
            const hi = touches(r);
            return (
              <path
                key={r.id}
                d={roundedPath(r.points)}
                data-route={r.kind}
                stroke={hi ? fg : P.link}
                strokeWidth={hi ? 0.2 : 0.12}
                strokeOpacity={vis === 'faded' ? 0.15 : 1}
                strokeDasharray={r.kind === 'supplier' ? '0.6 0.35' : r.kind === 'dataflow' ? '0.15 0.35' : undefined}
                className={layers.dataflows && r.kind !== 'supplier' ? 'flow-dash' : undefined}
              />
            );
          })}
          {layers.dataflows &&
            visibleRoutes
              .filter(({ r }) => r.kind === 'network' || r.kind === 'cloud' || r.kind === 'internet')
              .map(({ r, vis }) => <path key={`f-${r.id}`} d={roundedPath(r.points)} stroke={fg} strokeWidth={0.12} strokeDasharray="0.15 0.9" strokeOpacity={vis === 'faded' ? 0.15 : 0.9} className="flow-dash" />)}
        </g>

        {/* Internet and the site entrance, when something connects to them */}
        {(anyNetwork || layers.network) && routing.routerId && (
          <Marker x={routing.internet[0]} z={routing.internet[1]} icon={Globe} label="Internet" fg={fg} bg={bg} />
        )}
        {(anySupplier || layers.suppliers) && <Marker x={routing.entrance[0]} z={routing.entrance[1]} icon={DoorOpen} label="Site entrance" fg={fg} bg={bg} small />}

        {/* Devices */}
        {showDevices &&
          layout.assets.map((a) => {
            const st = statuses.get(a.assetId);
            const sel = isSel('asset', a.assetId);
            const { label, box, compact, tile } = routing.badges.get(a.assetId)!;
            const icon = compact ? Math.min(BADGE_ICON, box.w * 0.7) : BADGE_ICON;
            const Icon = CATEGORY_ICON[a.category];
            const asset = assetsById.get(a.assetId);
            const ov = overlays.get(a.assetId);
            const sampled = layers.sample && ov && ov.sampled > 0;
            return (
              <g
                key={a.assetId}
                data-asset={a.assetId}
                role="button"
                tabIndex={0}
                aria-label={`${asset?.name}, ${CATEGORY_SHORT[a.category]}${st ? `, ${st.label}` : ''}${layers.ce && ceBadges?.get(a.assetId) ? `, Cyber Essentials: ${ceBadges.get(a.assetId)!.map((b) => `${b.label} ${b.text}`).join(', ')}` : ''}`}
                aria-pressed={sel}
                onClick={(e) => (e.stopPropagation(), onSelect({ kind: 'asset', id: a.assetId }))}
                onKeyDown={keySelect({ kind: 'asset', id: a.assetId })}
                onFocus={() => setKbFocus(a.assetId)}
                onBlur={() => setKbFocus(null)}
                onMouseEnter={() => setHover(a.assetId)}
                onMouseLeave={() => setHover(null)}
                className="cursor-pointer outline-none focus-visible:[&>rect.badge-box]:stroke-[0.35]"
              >
                {tile && (
                  <>
                    <rect
                      className="badge-box"
                      x={box.x}
                      y={box.z}
                      width={box.w}
                      height={box.d}
                      rx={0.12}
                      fill={C.tileBg}
                      stroke={st ? STATE_COLOURS[st.state] : C.tileBorder}
                      strokeWidth={sel || isFocus(a.assetId) ? 0.32 : st ? 0.24 : 0.12}
                    />
                    {(() => {
                      const TileIcon = SERVICE_ICON[tileOf.get(a.assetId)?.icon ?? 'cloud'];
                      const size = Math.min(0.62, box.d * 0.36);
                      const lines = wrapLabel(label ?? '', TILE_FONT, box.w - 0.25);
                      return (
                        <>
                          <TileIcon x={a.position[0] - size / 2} y={box.z + 0.1} width={size} height={size} color={C.tileInk} strokeWidth={2.2} aria-hidden="true" />
                          {lines.map((line, li) => (
                            <text key={li} x={a.position[0]} y={box.z + 0.08 + size + 0.4 + li * 0.46} fontSize={TILE_FONT} fontWeight={700} textAnchor="middle" fill={C.tileInk}>
                              {line}
                            </text>
                          ))}
                        </>
                      );
                    })()}
                    {sel && <rect x={box.x - 0.15} y={box.z - 0.15} width={box.w + 0.3} height={box.d + 0.3} rx={0.2} fill="none" stroke={fg} strokeWidth={0.08} />}
                  </>
                )}
                {!tile && a.category === 'OT' && <rect x={box.x - 0.35} y={box.z - 0.35} width={box.w + 0.7} height={box.d + 0.7} fill="none" stroke="url(#hazard2d)" strokeWidth={0.3} />}
                {!tile && sampled && <rect x={box.x - 0.6} y={box.z - 0.6} width={box.w + 1.2} height={box.d + 1.2} fill="none" stroke={fg} strokeWidth={0.12} strokeDasharray="0.5 0.3" />}
                {tile && sampled && <rect x={box.x - 0.35} y={box.z - 0.35} width={box.w + 0.7} height={box.d + 0.7} fill="none" stroke={fg} strokeWidth={0.12} strokeDasharray="0.5 0.3" />}
                {!tile && (
                <>
                <rect
                  className="badge-box"
                  x={box.x}
                  y={box.z}
                  width={box.w}
                  height={box.d}
                  rx={0.12}
                  fill={bg}
                  stroke={st ? STATE_COLOURS[st.state] : fg}
                  strokeWidth={sel || isFocus(a.assetId) ? 0.32 : st ? 0.22 : 0.1}
                />
                <Icon x={compact ? a.position[0] - icon / 2 : box.x + 0.25} y={a.position[2] - icon / 2} width={icon} height={icon} color={fg} strokeWidth={2.2} aria-hidden="true" />
                {label && (
                  <text x={box.x + 0.25 + BADGE_ICON + 0.2} y={a.position[2] + BADGE_FONT * 0.36} fontSize={BADGE_FONT} fontWeight={700} fill={fg}>
                    {label}
                  </text>
                )}
                {sel && <rect x={box.x - 0.15} y={box.z - 0.15} width={box.w + 0.3} height={box.d + 0.3} rx={0.2} fill="none" stroke={fg} strokeWidth={0.08} />}
                </>
                )}
              </g>
            );
          })}

        {/* People: initials in a circle; name on hover, focus or selection */}
        {layers.people &&
          layout.people.map((p) => {
            const person = company.people.find((x) => x.id === p.personId);
            const sel = isSel('person', p.personId);
            const [x, , z] = p.position;
            return (
              <g
                key={p.personId}
                role="button"
                tabIndex={0}
                aria-label={person ? `${person.name}, ${person.jobTitle}` : 'Person'}
                aria-pressed={sel}
                onClick={(e) => (e.stopPropagation(), onSelect({ kind: 'person', id: p.personId }))}
                onKeyDown={keySelect({ kind: 'person', id: p.personId })}
                onFocus={() => setKbFocus(p.personId)}
                onBlur={() => setKbFocus(null)}
                onMouseEnter={() => setHover(p.personId)}
                onMouseLeave={() => setHover(null)}
                className="cursor-pointer outline-none"
              >
                <circle cx={x} cy={z} r={0.55} fill={person ? ROLE_GREYS[person.role] : '#9e9e9e'} stroke={fg} strokeWidth={sel || isFocus(p.personId) ? 0.24 : 0.08} />
              </g>
            );
          })}

        {/* Initials drawn on top of the person markers, outside the buttons (their accessible name is the full name) */}
        {layers.people && (
          <g pointerEvents="none" aria-hidden="true">
            {layout.people.map((p) => {
              const person = company.people.find((x) => x.id === p.personId);
              return (
                <text key={p.personId} x={p.position[0]} y={p.position[2] + 0.18} fontSize={0.48} fontWeight={700} textAnchor="middle" fill={person && ['manager', 'operator'].includes(person.role) ? '#ffffff' : '#111111'}>
                  {initials(person?.name ?? '', person?.jobTitle)}
                </text>
              );
            })}
          </g>
        )}

        {/* Suppliers: vans always parked in their bays */}
        {layout.suppliers.map((s) => {
          const supplier = company.suppliers.find((x) => x.id === s.supplierId);
          const sel = isSel('supplier', s.supplierId);
          const box = vanBox(s.position);
          return (
            <g
              key={s.supplierId}
              role="button"
              tabIndex={0}
              aria-label={`${clean(supplier?.name ?? '')}, supplier van`}
              aria-pressed={sel}
              onClick={(e) => (e.stopPropagation(), onSelect({ kind: 'supplier', id: s.supplierId }))}
              onKeyDown={keySelect({ kind: 'supplier', id: s.supplierId })}
              className="cursor-pointer outline-none"
            >
              <rect x={box.x} y={box.z} width={box.w} height={box.d} rx={0.12} fill={sel ? P.walkway : bg} stroke={fg} strokeWidth={sel ? 0.3 : 0.1} />
              <Truck x={box.x + 0.2} y={s.position[2] - 0.38} width={0.76} height={0.76} color={sel ? '#111111' : fg} strokeWidth={2.2} aria-hidden="true" />
              <text x={box.x + 1.1} y={s.position[2] + 0.2} fontSize={0.55} fontWeight={700} fill={sel ? '#111111' : fg}>
                Van
              </text>
            </g>
          );
        })}

        {/* Labels last, on solid backgrounds, so lines never run through text */}
        <g pointerEvents="none">
          {labels.map((l) => (
            <g key={l.id} data-label={l.id}>
              {l.leader && <Leader from={l.box} to={l.anchor} stroke={fg} />}
              <rect x={l.box.x} y={l.box.z} width={l.box.w} height={l.box.d} rx={0.1} fill={bg} stroke={fg} strokeOpacity={0.35} strokeWidth={0.05} />
              {l.lines.map((line, i) => (
                <text key={i} x={l.box.x + 0.2} y={l.box.z + 0.1 + (i + 1) * LINE_H - 0.2} fontSize={LABEL_FONT} fontWeight={700} fill={tone(line.tone)}>
                  {line.text}
                </text>
              ))}
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}

/** A thin line from a label that had to move back to the thing it belongs to. */
function Leader({ from, to, stroke }: { from: Rect; to: Rect; stroke: string }) {
  const tx = to.x + to.w / 2;
  const tz = to.z + to.d / 2;
  const fx = Math.max(from.x, Math.min(tx, from.x + from.w));
  const fz = Math.max(from.z, Math.min(tz, from.z + from.d));
  const ex = Math.max(to.x, Math.min(fx, to.x + to.w));
  const ez = Math.max(to.z, Math.min(fz, to.z + to.d));
  return <line x1={fx} y1={fz} x2={ex} y2={ez} stroke={stroke} strokeWidth={0.06} strokeOpacity={0.7} />;
}

function Marker({ x, z, icon: Icon, label, fg, bg, small = false }: { x: number; z: number; icon: LucideIcon; label: string; fg: string; bg: string; small?: boolean }) {
  const w = 0.25 + 0.75 + 0.2 + textWidth(label, 0.55) + 0.3;
  const h = small ? 1.1 : 1.25;
  return (
    <g pointerEvents="none" data-marker={label}>
      <rect x={x - w / 2} y={z - h / 2} width={w} height={h} rx={h / 2} fill={bg} stroke={fg} strokeWidth={0.1} />
      <Icon x={x - w / 2 + 0.25} y={z - 0.375} width={0.75} height={0.75} color={fg} strokeWidth={2.2} aria-hidden="true" />
      <text x={x - w / 2 + 1.2} y={z + 0.2} fontSize={0.55} fontWeight={700} fill={fg}>
        {label}
      </text>
    </g>
  );
}
