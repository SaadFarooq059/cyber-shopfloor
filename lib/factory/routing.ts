/**
 * Cable routes for the factory views. Pure and deterministic, shared by the 2D plan and the 3D scene.
 *
 * Every connection (device → router, router → cloud and internet, supplier van → site entrance → device, field
 * sensors → cloud) is routed with right angles along the corridors between areas, never across an area's title, a
 * device or another area's floor. A* on a fine grid, with a penalty for each turn and for hugging walls; then routes
 * that share a corridor are spread into parallel lanes (bundled), and corners are left for the renderer to round.
 *
 * The same boxes the router avoids (area titles, device badges, vans) are exported, so the 2D plan draws exactly
 * what the router planned around, and the unit test checks the result against them.
 */
import type { Company } from '@/lib/schema/company';
import type { AssetCategory } from '@/lib/schema/common';
import type { AssetLayout, FactoryLayout, Rect, ZoneLayout } from './layout';
import { textWidth } from './text';
import { facePath, planBox, planPoint } from './cloud';

export type Pt = [number, number]; // x, z (ground plane)
export type RouteKind = 'network' | 'cloud' | 'internet' | 'supplier' | 'dataflow';
export type Route = {
  id: string;
  kind: RouteKind;
  /** Asset, supplier or special ids at each end ("internet", "entrance"). */
  from: string;
  to: string;
  /** Every id this route belongs to (for highlighting: selecting any of them lights the route). */
  ids: string[];
  points: Pt[];
};

export type RoutingResult = {
  routes: Route[];
  entrance: Pt;
  internet: Pt;
  /** Router asset id, if the company has a network device. */
  routerId?: string;
  /** Device badges as drawn on the plan (compact, icon-only ones in crowded areas). */
  badges: Map<string, Badge>;
};

// ---- Shared geometry: what the 2D plan draws and the router avoids -----------------------------------------------

/** Short, plain category labels for device badges (never cryptic abbreviations). */
export const CATEGORY_SHORT: Record<AssetCategory, string> = {
  IT: 'Computer',
  OT: 'Machine',
  Network: 'Network',
  Mobile: 'Mobile',
  Cloud: 'Cloud',
  IoT: 'Sensor',
};

export { textWidth };

export const TITLE_SIZE_MAX = 1.0;
export const TITLE_SIZE_MIN = 0.55;

/** An area's title on the plan: "01 PRODUCTION FLOOR", shrunk to fit, with its box (the router never crosses it). */
export function zoneTitle(zone: ZoneLayout, index: number): { text: string; size: number; box: Rect; subtitle?: string } {
  const text = `${String(index + 1).padStart(2, '0')} ${zone.name.toUpperCase()}`;
  const avail = Math.max(1, zone.rect.w - 0.8);
  let size = TITLE_SIZE_MAX;
  let shown = text;
  while (size > TITLE_SIZE_MIN && textWidth(shown, size) > avail) size -= 0.05;
  // Still too long at the smallest size: cut it short with an ellipsis (the full name is in the list and details).
  while (shown.length > 4 && textWidth(shown, size) > avail) shown = `${shown.slice(0, -2).trimEnd()}…`;
  const w = Math.min(avail, textWidth(shown, size)) + 0.3;
  const subtitle = undefined as string | undefined;
  const h = size * 1.25 + (subtitle ? 0.85 : 0) + 0.2;
  return { text: shown, size, box: { x: zone.rect.x + 0.3, z: zone.rect.z + 0.3, w: Math.min(w, zone.rect.w - 0.6), d: h }, ...(subtitle ? { subtitle } : {}) };
}

export const BADGE_H = 1.25;
export const BADGE_FONT = 0.55;
export const BADGE_ICON = 0.75;

/** A device's badge on the plan: icon plus a short label, sized so the label always fits. */
export function deviceBadge(a: Pick<AssetLayout, 'category' | 'position'>): { label: string; box: Rect } {
  const label = CATEGORY_SHORT[a.category];
  const w = 0.25 + BADGE_ICON + 0.2 + textWidth(label, BADGE_FONT) + 0.3;
  return { label, box: { x: a.position[0] - w / 2, z: a.position[2] - BADGE_H / 2, w, d: BADGE_H } };
}

export type Badge = { label: string | null; box: Rect; compact: boolean; tile?: boolean };

/**
 * Every device's badge on the plan. Areas where full badges would touch get compact, icon-only badges, sized to the
 * space between devices (the name is still on hover, focus, selection and in the list).
 */
export function deviceBadges(company: Company, layout: FactoryLayout): Map<string, Badge> {
  const out = new Map<string, Badge>();
  void company;
  // Cloud services: their tile on the cloud pictogram (plan positions).
  const cloud = layout.view === 'plan' ? layout.cloud : null;
  if (cloud) for (const t of cloud.plan.shape.tiles) out.set(t.assetId, { label: t.label, box: planBox(cloud.plan.place, t.x, t.y, t.w, t.h), compact: false, tile: true });
  for (const z of layout.zones) {
    const here = layout.assets.filter((a) => a.zoneId === z.zoneId && !out.has(a.assetId));
    const full = here.map((a) => ({ a, b: deviceBadge(a) }));
    let crowded = false;
    let minGap = Infinity;
    for (let i = 0; i < full.length; i++)
      for (let j = i + 1; j < full.length; j++) {
        const A = full[i]!;
        const B = full[j]!;
        const dx = Math.abs(A.a.position[0] - B.a.position[0]);
        const dz = Math.abs(A.a.position[2] - B.a.position[2]);
        if (dx < (A.b.box.w + B.b.box.w) / 2 + 0.3 && dz < BADGE_H + 0.3) crowded = true;
        minGap = Math.min(minGap, Math.max(dx, dz));
      }
    for (const { a, b } of full) {
      if (!crowded) {
        out.set(a.assetId, { ...b, compact: false });
        continue;
      }
      const size = Math.max(0.6, Math.min(BADGE_H, minGap - 0.45));
      out.set(a.assetId, { label: null, compact: true, box: { x: a.position[0] - size / 2, z: a.position[2] - size / 2, w: size, d: size } });
    }
  }
  return out;
}

export const VAN_W = 2.6;
export const VAN_D = 1.4;
export function vanBox(p: [number, number, number]): Rect {
  return { x: p[0] - VAN_W / 2, z: p[2] - VAN_D / 2, w: VAN_W, d: VAN_D };
}

/** The site entrance: a gate in the corridor on the side of the building facing the supplier vans. */
export function siteEntrance(layout: FactoryLayout): Pt {
  const b = layout.building;
  return [b.x - 1.4, b.z + b.d / 2];
}

/** Where "the internet" is drawn on the plan: outside the site, top left. */
export function internetSpot(layout: FactoryLayout): Pt {
  const b = layout.bounds;
  return [b.x - 1, b.z - 2.6];
}

/** The site's router: the first network device in an office, else the first network device anywhere. */
export function routerOf(company: Company, layout: FactoryLayout): AssetLayout | undefined {
  const office = new Set(company.zones.filter((z) => z.type === 'office').map((z) => z.id));
  const net = layout.assets.filter((a) => a.category === 'Network');
  return net.find((a) => office.has(a.zoneId)) ?? net[0];
}

export function inset(r: Rect, by: number): Rect {
  return { x: r.x + by, z: r.z + by, w: Math.max(0, r.w - 2 * by), d: Math.max(0, r.d - 2 * by) };
}

export function grow(r: Rect, by: number): Rect {
  return inset(r, -by);
}

// ---- Grid and A* --------------------------------------------------------------------------------------------------

const CELL = 0.25;
const TURN = 3;
const NEAR_WALL = 0.7;
const IN_ZONE = 0.6;
/** Routes keep this far outside other areas' walls, so spreading into lanes (at most ±LANE_MAX) never reaches a floor. */
const WALL_BAND = 0.32;
const LANE_MAX = 0.24;

type Grid = {
  x0: number;
  z0: number;
  cols: number;
  rows: number;
  /** Hard obstacle id + 1 per cell (0 = free, -1 = more than one). */
  hard: Int32Array;
  /** Zone index + 1 whose interior covers the cell (0 = corridor). */
  zone: Int32Array;
  /** Extra cost per cell (near walls). */
  extra: Float32Array;
};

type Obstacle = { id: string; rect: Rect };

function buildGrid(area: Rect, zones: ZoneLayout[], hard: Obstacle[]): Grid {
  const cols = Math.ceil(area.w / CELL) + 1;
  const rows = Math.ceil(area.d / CELL) + 1;
  const g: Grid = { x0: area.x, z0: area.z, cols, rows, hard: new Int32Array(cols * rows), zone: new Int32Array(cols * rows), extra: new Float32Array(cols * rows) };
  const span = (r: Rect) => ({
    c0: Math.max(0, Math.floor((r.x - g.x0) / CELL)),
    c1: Math.min(cols - 1, Math.ceil((r.x + r.w - g.x0) / CELL)),
    r0: Math.max(0, Math.floor((r.z - g.z0) / CELL)),
    r1: Math.min(rows - 1, Math.ceil((r.z + r.d - g.z0) / CELL)),
  });
  const centre = (c: number, r: number): Pt => [g.x0 + c * CELL, g.z0 + r * CELL];
  const inside = (p: Pt, r: Rect) => p[0] > r.x && p[0] < r.x + r.w && p[1] > r.z && p[1] < r.z + r.d;
  zones.forEach((z, i) => {
    const r = grow(z.rect, WALL_BAND);
    const s = span(r);
    for (let row = s.r0; row <= s.r1; row++)
      for (let c = s.c0; c <= s.c1; c++) {
        if (!inside(centre(c, row), r)) continue;
        g.zone[row * cols + c] = i + 1;
      }
    const near = grow(z.rect, NEAR_WALL);
    const n = span(near);
    for (let row = n.r0; row <= n.r1; row++)
      for (let c = n.c0; c <= n.c1; c++) if (inside(centre(c, row), near) && !inside(centre(c, row), r)) g.extra[row * cols + c] = 0.8;
  });
  hard.forEach((o, i) => {
    const s = span(o.rect);
    for (let row = s.r0; row <= s.r1; row++)
      for (let c = s.c0; c <= s.c1; c++) {
        if (!inside(centre(c, row), o.rect)) continue;
        const k = row * cols + c;
        g.hard[k] = g.hard[k] === 0 ? i + 1 : -1;
      }
  });
  return g;
}

/** Binary min-heap of state indices keyed by f-score. */
class Heap {
  private items: number[] = [];
  private keys: number[] = [];
  get size() {
    return this.items.length;
  }
  push(item: number, key: number) {
    const a = this.items;
    const k = this.keys;
    a.push(item);
    k.push(key);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p]! <= k[i]!) break;
      [a[p], a[i]] = [a[i]!, a[p]!];
      [k[p], k[i]] = [k[i]!, k[p]!];
      i = p;
    }
  }
  pop(): number {
    const a = this.items;
    const k = this.keys;
    const top = a[0]!;
    const lastA = a.pop()!;
    const lastK = k.pop()!;
    if (a.length) {
      a[0] = lastA;
      k[0] = lastK;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && k[l]! < k[m]!) m = l;
        if (r < a.length && k[r]! < k[m]!) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i]!, a[m]!];
        [k[m], k[i]] = [k[i]!, k[m]!];
        i = m;
      }
    }
    return top;
  }
}

const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

type Allow = { zones: Set<number>; hard: Set<number> };

/** Orthogonal A* from a to b. Returns grid cells (as world points), or null if there's no way through. */
function astar(g: Grid, a: Pt, b: Pt, allow: Allow): Pt[] | null {
  const toCell = (p: Pt) => [Math.round((p[0] - g.x0) / CELL), Math.round((p[1] - g.z0) / CELL)] as const;
  const [sc, sr] = toCell(a);
  const [tc, tr] = toCell(b);
  const N = g.cols * g.rows;
  const best = new Float32Array(N * 4).fill(Infinity);
  const prev = new Int32Array(N * 4).fill(-1);
  const heap = new Heap();
  const passable = (k: number) => {
    const h = g.hard[k]!;
    if (h !== 0 && !(h > 0 && allow.hard.has(h - 1))) return false;
    const z = g.zone[k]!;
    return z === 0 || allow.zones.has(z - 1);
  };
  const h = (c: number, r: number) => Math.abs(c - tc) + Math.abs(r - tr);
  for (let d = 0; d < 4; d++) {
    const s = (sr * g.cols + sc) * 4 + d;
    best[s] = 0;
    heap.push(s, h(sc, sr));
  }
  let goal = -1;
  while (heap.size) {
    const s = heap.pop();
    const cell = s >> 2;
    const d = s & 3;
    const c = cell % g.cols;
    const r = (cell / g.cols) | 0;
    if (c === tc && r === tr) {
      goal = s;
      break;
    }
    const base = best[s]!;
    for (let nd = 0; nd < 4; nd++) {
      const [dc, dr] = DIRS[nd]!;
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows) continue;
      const nk = nr * g.cols + nc;
      const isGoal = nc === tc && nr === tr;
      if (!isGoal && !passable(nk)) continue;
      const cost = base + 1 + g.extra[nk]! + (g.zone[nk]! ? IN_ZONE : 0) + (nd !== d ? TURN : 0);
      const ns = nk * 4 + nd;
      if (cost < best[ns]!) {
        best[ns] = cost;
        prev[ns] = s;
        heap.push(ns, cost + h(nc, nr));
      }
    }
  }
  if (goal < 0) return null;
  const cells: Pt[] = [];
  for (let s = goal; s >= 0; s = prev[s]!) {
    const cell = s >> 2;
    cells.push([g.x0 + (cell % g.cols) * CELL, g.z0 + ((cell / g.cols) | 0) * CELL]);
    if (prev[s]! < 0) break;
  }
  return cells.reverse();
}

/** Keeps only the corner points of an orthogonal path, starting and ending exactly at the given ends. */
export function corners(cells: Pt[], a: Pt, b: Pt): Pt[] {
  if (cells.length < 2) return [a, b];
  const pts: Pt[] = [cells[0]!];
  for (let i = 1; i < cells.length - 1; i++) {
    const p = cells[i - 1]!;
    const q = cells[i]!;
    const r = cells[i + 1]!;
    const sameDir = (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]) === 0;
    if (!sameDir) pts.push(q);
  }
  pts.push(cells[cells.length - 1]!);
  // Snap the ends onto the real endpoints while keeping right angles.
  const fix = (end: Pt, next: Pt | undefined, list: Pt[], at: number) => {
    const old = list[at]!;
    list[at] = end;
    if (!next) return;
    if (Math.abs(next[0] - old[0]) < 1e-6) list.splice(at === 0 ? 1 : at, 0, [old[0], end[1]]);
    else list.splice(at === 0 ? 1 : at, 0, [end[0], old[1]]);
  };
  fix(a, pts[1], pts, 0);
  fix(b, pts[pts.length - 2], pts, pts.length - 1);
  return dedupe(pts);
}

function dedupe(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (last && Math.abs(last[0] - p[0]) < 1e-6 && Math.abs(last[1] - p[1]) < 1e-6) continue;
    out.push(p);
  }
  // Drop middle points of straight runs.
  return out.filter((p, i) => {
    if (i === 0 || i === out.length - 1) return true;
    const a = out[i - 1]!;
    const c = out[i + 1]!;
    return !((Math.abs(a[0] - p[0]) < 1e-6 && Math.abs(c[0] - p[0]) < 1e-6) || (Math.abs(a[1] - p[1]) < 1e-6 && Math.abs(c[1] - p[1]) < 1e-6));
  });
}

// ---- Bundling: routes sharing a corridor get parallel lanes ---------------------------------------------------------

const LANE = 0.16;

/** Spreads corridor runs into lanes; runs inside an area stay put (devices there can be packed tight). */
function bundle(routes: Route[], zones: Rect[]): void {
  const insideZone = (p: Pt, q: Pt) => {
    const mx = (p[0] + q[0]) / 2;
    const mz = (p[1] + q[1]) / 2;
    return zones.some((r) => mx > r.x && mx < r.x + r.w && mz > r.z && mz < r.z + r.d);
  };
  type Seg = { route: number; seg: number; horizontal: boolean; at: number; lo: number; hi: number };
  const segs: Seg[] = [];
  routes.forEach((r, ri) => {
    for (let i = 0; i < r.points.length - 1; i++) {
      // First and last segments stay on their device; only corridor runs are spread.
      if (i === 0 || i === r.points.length - 2) continue;
      const p = r.points[i]!;
      const q = r.points[i + 1]!;
      if (insideZone(p, q)) continue;
      const horizontal = Math.abs(p[1] - q[1]) < 1e-6;
      segs.push({ route: ri, seg: i, horizontal, at: horizontal ? p[1] : p[0], lo: Math.min(horizontal ? p[0] : p[1], horizontal ? q[0] : q[1]), hi: Math.max(horizontal ? p[0] : p[1], horizontal ? q[0] : q[1]) });
    }
  });
  const offsets = new Map<string, number>();
  const groups = new Map<string, Seg[]>();
  for (const s of segs) {
    const key = `${s.horizontal ? 'h' : 'v'}:${s.at.toFixed(2)}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(s);
  }
  for (const list of groups.values()) {
    // Lanes for segments whose ranges overlap; one lane per route.
    const routesHere = [...new Set(list.filter((s) => list.some((o) => o !== s && o.route !== s.route && o.lo < s.hi && s.lo < o.hi)).map((s) => s.route))].sort((a, b) => a - b);
    const n = routesHere.length;
    if (n < 2) continue;
    const spacing = Math.min(LANE, (2 * LANE_MAX) / Math.max(1, n - 1));
    routesHere.forEach((ri, k) => {
      for (const s of list) if (s.route === ri) offsets.set(`${s.route}:${s.seg}`, (k - (n - 1) / 2) * spacing);
    });
  }
  routes.forEach((r, ri) => {
    const pts = r.points.map((p) => [...p] as Pt);
    for (let i = 1; i < r.points.length - 2; i++) {
      const off = offsets.get(`${ri}:${i}`);
      if (!off) continue;
      const p = r.points[i]!;
      const q = r.points[i + 1]!;
      const horizontal = Math.abs(p[1] - q[1]) < 1e-6;
      if (horizontal) {
        pts[i]![1] += off;
        pts[i + 1]![1] += off;
      } else {
        pts[i]![0] += off;
        pts[i + 1]![0] += off;
      }
    }
    r.points = pts;
  });
}

// ---- Building the routes ---------------------------------------------------------------------------------------------

/** Hard obstacles: every area title, device badge and van (with a small margin). */
export function obstacles(company: Company, layout: FactoryLayout, badges = deviceBadges(company, layout)): Obstacle[] {
  const list: Obstacle[] = [];
  layout.zones.forEach((z, i) => list.push({ id: `title:${z.zoneId}`, rect: grow(zoneTitle(z, i).box, 0.1) }));
  for (const a of layout.assets) {
    const b = badges.get(a.assetId)!;
    list.push({ id: `asset:${a.assetId}`, rect: grow(b.box, b.compact ? 0.04 : 0.12) });
  }
  for (const s of layout.suppliers) list.push({ id: `supplier:${s.supplierId}`, rect: grow(vanBox(s.position), 0.12) });
  void company;
  return list;
}

export function computeRoutes(company: Company, layout: FactoryLayout): RoutingResult {
  const badges = deviceBadges(company, layout);
  const hard = obstacles(company, layout, badges);
  const entrance = siteEntrance(layout);
  const internet = internetSpot(layout);
  const b = layout.bounds;
  const area: Rect = { x: Math.min(b.x, internet[0]) - 4, z: Math.min(b.z, internet[1]) - 4, w: b.w + 10, d: b.d + 10 };
  const grid = buildGrid(area, layout.zones, hard);
  const zoneIndex = new Map(layout.zones.map((z, i) => [z.zoneId, i]));
  const hardIndex = new Map(hard.map((o, i) => [o.id, i]));
  const assetById = new Map(layout.assets.map((a) => [a.assetId, a]));
  const router = routerOf(company, layout);
  const routes: Route[] = [];

  const end = (id: string): { pt: Pt; zone?: number; hard?: number } => {
    if (id === 'entrance') return { pt: entrance };
    if (id === 'internet') return { pt: internet };
    const a = assetById.get(id);
    if (a) return { pt: [a.position[0], a.position[2]], zone: zoneIndex.get(a.zoneId), hard: hardIndex.get(`asset:${id}`) };
    const s = layout.suppliers.find((x) => x.supplierId === id);
    if (s) return { pt: [s.position[0], s.position[2]], hard: hardIndex.get(`supplier:${id}`) };
    throw new Error(`unknown route end ${id}`);
  };
  const route = (kind: RouteKind, from: string, to: string, ids: string[]): Pt[] | null => {
    const a = end(from);
    const z = end(to);
    const allow: Allow = { zones: new Set([a.zone, z.zone].filter((x): x is number => x !== undefined)), hard: new Set([a.hard, z.hard].filter((x): x is number => x !== undefined)) };
    const cells = astar(grid, a.pt, z.pt, allow);
    void kind;
    void ids;
    return cells ? corners(cells, a.pt, z.pt) : null;
  };
  const add = (kind: RouteKind, from: string, to: string, ids: string[], points: Pt[] | null) => {
    if (points && points.length >= 2) routes.push({ id: `${kind}:${from}>${to}`, kind, from, to, ids, points });
  };

  // Cloud services: one trunk line to the entry point on the cloud's bottom edge, then along the bus to each tile.
  const cloud = layout.view === 'plan' ? layout.cloud : null;
  const tileOf = new Map((cloud?.plan.shape.tiles ?? []).map((t) => [t.assetId, t]));
  const cloudZone = cloud ? zoneIndex.get(cloud.zoneId) : undefined;
  const trunk = new Map<string, Pt[] | null>();
  const toCloud = (from: string, tileId: string): Pt[] | null => {
    if (!cloud) return null;
    const zr = layout.zones[cloudZone!]!.rect;
    const ex = cloud.plan.entry;
    const face = facePath(cloud.plan.shape, tileOf.get(tileId)!, ex).map(([x, y]) => planPoint(cloud.plan.place, x, y));
    if (!trunk.has(from)) {
      // From below the cloud zone, in the corridor; if there's no corridor there, straight into the zone.
      const a = end(from);
      const outside: Pt = [face[0]![0], zr.z + zr.d + 0.45];
      let cells = astar(grid, a.pt, outside, { zones: new Set([a.zone].filter((x): x is number => x !== undefined)), hard: new Set([a.hard].filter((x): x is number => x !== undefined)) });
      let pts = cells ? corners(cells, a.pt, outside) : null;
      if (!pts) {
        cells = astar(grid, a.pt, face[0]!, { zones: new Set([a.zone, cloudZone].filter((x): x is number => x !== undefined)), hard: new Set([a.hard].filter((x): x is number => x !== undefined)) });
        pts = cells ? corners(cells, a.pt, face[0]!) : null;
      }
      trunk.set(from, pts);
    }
    const t = trunk.get(from);
    return t ? dedupe([...t, ...face]) : null;
  };

  const fieldZones = new Set(layout.zones.filter((z) => z.kind === 'field').map((z) => z.zoneId));
  if (router) {
    for (const a of layout.assets) {
      if (a.assetId === router.assetId) continue;
      if (tileOf.has(a.assetId)) add('cloud', router.assetId, a.assetId, [router.assetId, a.assetId], toCloud(router.assetId, a.assetId));
      else if (a.category === 'Cloud') add('cloud', router.assetId, a.assetId, [router.assetId, a.assetId], route('cloud', router.assetId, a.assetId, []));
      else if (!fieldZones.has(a.zoneId)) add('network', a.assetId, router.assetId, [a.assetId, router.assetId], route('network', a.assetId, router.assetId, []));
    }
    add('internet', router.assetId, 'internet', [router.assetId, 'internet'], route('internet', router.assetId, 'internet', []));
  }
  // Field sensors report straight to the cloud.
  const firstCloud = layout.assets.find((a) => a.category === 'Cloud');
  for (const a of layout.assets) {
    if (!fieldZones.has(a.zoneId) || a.category === 'Cloud') continue;
    if (firstCloud && tileOf.has(firstCloud.assetId)) add('dataflow', a.assetId, firstCloud.assetId, [a.assetId, firstCloud.assetId], toCloud(a.assetId, firstCloud.assetId));
    else if (firstCloud) add('dataflow', a.assetId, firstCloud.assetId, [a.assetId, firstCloud.assetId], route('dataflow', a.assetId, firstCloud.assetId, []));
    else add('dataflow', a.assetId, 'internet', [a.assetId, 'internet'], route('dataflow', a.assetId, 'internet', []));
  }
  // Suppliers: van → site entrance → each device they reach.
  for (const s of layout.suppliers) {
    if (!s.links.length) continue;
    const toGate = route('supplier', s.supplierId, 'entrance', []);
    for (const l of s.links) {
      const inside = tileOf.has(l.assetId) ? toCloud('entrance', l.assetId) : route('supplier', 'entrance', l.assetId, []);
      if (!toGate || !inside) continue;
      add('supplier', s.supplierId, l.assetId, [s.supplierId, l.assetId], dedupe([...toGate, ...inside.slice(1)]));
    }
  }
  // Lines to the cloud share one trunk (drawn once, on top of each other) rather than spreading into lanes.
  bundle(
    routes.filter((r) => !tileOf.has(r.to)),
    layout.zones.map((z) => z.rect),
  );
  return { routes, entrance, internet, badges, ...(router ? { routerId: router.assetId } : {}) };
}

// ---- Geometry helpers used by renderers and tests -----------------------------------------------------------------

/** True if an axis-aligned segment passes through the inside of a rectangle (touching the edge doesn't count). */
export function segmentHitsRect(p: Pt, q: Pt, r: Rect, eps = 1e-6): boolean {
  const minX = Math.min(p[0], q[0]);
  const maxX = Math.max(p[0], q[0]);
  const minZ = Math.min(p[1], q[1]);
  const maxZ = Math.max(p[1], q[1]);
  return maxX > r.x + eps && minX < r.x + r.w - eps && maxZ > r.z + eps && minZ < r.z + r.d - eps;
}

/** SVG path for a route with rounded corners. */
export function roundedPath(points: Pt[], radius = 0.45): string {
  if (points.length < 2) return '';
  const f = (n: number) => n.toFixed(2);
  let d = `M${f(points[0]![0])},${f(points[0]![1])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i - 1]!;
    const q = points[i]!;
    const r = points[i + 1]!;
    const lenIn = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const lenOut = Math.hypot(r[0] - q[0], r[1] - q[1]);
    const rad = Math.min(radius, lenIn / 2, lenOut / 2);
    const a: Pt = [q[0] - ((q[0] - p[0]) / (lenIn || 1)) * rad, q[1] - ((q[1] - p[1]) / (lenIn || 1)) * rad];
    const b: Pt = [q[0] + ((r[0] - q[0]) / (lenOut || 1)) * rad, q[1] + ((r[1] - q[1]) / (lenOut || 1)) * rad];
    d += ` L${f(a[0])},${f(a[1])} Q${f(q[0])},${f(q[1])} ${f(b[0])},${f(b[1])}`;
  }
  const last = points[points.length - 1]!;
  return `${d} L${f(last[0])},${f(last[1])}`;
}

/** Total length of a polyline. */
export function routeLength(points: Pt[]): number {
  let n = 0;
  for (let i = 1; i < points.length; i++) n += Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]);
  return n;
}

/** Point at fraction t (0..1) along a polyline. */
export function pointAlong(points: Pt[], t: number): Pt {
  const total = routeLength(points);
  let want = Math.max(0, Math.min(1, t)) * total;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (want <= len || i === points.length - 1) {
      const k = len ? Math.min(1, want / len) : 0;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    }
    want -= len;
  }
  return points[points.length - 1]!;
}
