/**
 * The cloud zone, drawn the same way in both views: one cloud pictogram (a flat cloud silhouette, like the symbol on
 * a safety sign) with each online service as a tile set into it, a sign plate on its front edge, and a small "home &
 * mobile working" tile beside it when the company has remote or mobile devices. Pure and deterministic, for any
 * company (0 to 10 or more services, long names).
 *
 * The shape is built once in its own units (metres in the 3D scene): x to the right and y up the cloud's face, with
 * the origin at the middle of its bottom edge. It is then placed twice: standing above the back of the building,
 * leaning back towards the camera, in 3D; and scaled into the cloud zone's rectangle on the 2D plan.
 *
 * Links: one line comes up to the cloud's bottom edge at its entry point, then runs along a bus under the tiles,
 * with a short drop to each tile, so the services hang off the cloud rather than off long lines across the sky.
 */
import type { Company } from '@/lib/schema/company';
import type { AssetCategory } from '@/lib/schema/common';
import type { FactoryLayout, Rect, Vec3 } from './layout';
import { fitText, textWidth } from './text';

export type Pt2 = [number, number];
export type ServiceIcon = 'mail' | 'database' | 'web' | 'device' | 'cloud';

/** A service tile: centre x, bottom y, width and height (local units). */
export type CloudTile = { assetId: string; name: string; label: string; icon: ServiceIcon; x: number; y: number; w: number; h: number };
/** The sign plate on the cloud's front edge: centre x and y, size, and the text size that fits. */
export type CloudSign = { text: string; x: number; y: number; w: number; h: number; size: number };
/** The home & mobile working tile beside (or below) the cloud, and the short link from the cloud's edge to it. */
export type HomeTile = { label: string; names: string[]; x: number; y: number; w: number; h: number; link: [Pt2, Pt2] };

export type CloudShape = {
  /** Width of the cloud body (without the home tile), the height of its rounded base and its corner radius. */
  w: number;
  base: number;
  corner: number;
  /** Half-length of the straight part of the base: the entry point stays within it. */
  straight: number;
  outline: Pt2[];
  /** The circles along the top (for tracing a grown outline: the pictogram's border). */
  bumps: Bump[];
  tiles: CloudTile[];
  busY: number;
  sign: CloudSign;
  home: HomeTile | null;
  /** Everything (cloud, sign and home tile) in local units. */
  bbox: { x0: number; x1: number; y0: number; y1: number };
};

export const TILE_H = 2.2;
export const TILE_Y = 1.0;
export const BUS_Y = 0.72;
const SIGN_H = 0.95;
const SIGN_MAX_W = 12;
const GAP = 0.45;
const ROW_GAP = 0.5;
const HOME_W = 2.4;

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** "Email & office suite (cloud)" → "Email & office"; "Customer hire portal" → "Hire portal". The full name is shown on hover and in the list. */
export function shortServiceName(name: string): string {
  let s = name.replace(/\s*\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  s = s.replace(/^(customer|company|online|cloud)\s+/i, '');
  s = s.replace(/\s+(suite|system|systems|service|services|platform|software|app|online)$/i, '');
  s = s.charAt(0).toUpperCase() + s.slice(1);
  return s || name.trim();
}

export function serviceIcon(name: string, category: AssetCategory): ServiceIcon {
  if (category !== 'Cloud') return category === 'Mobile' || category === 'IT' ? 'device' : 'cloud';
  // The same keywords the 3D models use (lib/factory/arrange.ts), kept here so the plan doesn't load the model list.
  if (/e-?mail|mail|office suite|files/i.test(name)) return 'mail';
  if (/\berp\b|accounts|finance system|database|server/i.test(name)) return 'database';
  if (/portal|website|web|shop|ordering/i.test(name)) return 'web';
  return 'cloud';
}

const REMOTE = /\b(at home|home work|homeworking|working from home|home office|remote work|remote staff)/i;

/** Devices used away from the site: mobile devices, and anything described as used at home or for remote working. */
export function remoteAssets(company: Company, cloudZoneIds: Set<string>) {
  return company.assets.filter((a) => !cloudZoneIds.has(a.zoneId) && (a.category === 'Mobile' || REMOTE.test(`${a.name} ${a.description ?? ''}`)));
}

/** Splits a label over at most `lines` lines that fit a width, cutting the last one short if needed. */
export function wrapLabel(text: string, size: number, maxW: number, lines = 2): string[] {
  const words = text.split(' ');
  const out: string[] = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const next = cur ? `${cur} ${words[i]}` : words[i]!;
    if (textWidth(next, size) <= maxW || !cur) cur = next;
    else {
      out.push(cur);
      cur = words[i]!;
      if (out.length === lines - 1) {
        cur = words.slice(i).join(' ');
        break;
      }
    }
  }
  if (cur) out.push(cur);
  return out.slice(0, lines).map((l) => fitText(l, size, maxW));
}

export type Bump = { x: number; y: number; r: number };

/** Inside the cloud: its base (a rectangle with rounded corners of radius `corner`) or one of the bumps on top. */
function insideFn(straight: number, base: number, corner: number, bumps: Bump[], grow: number) {
  const R = corner;
  return (x: number, y: number): boolean => {
    const ax = Math.abs(x);
    if (ax <= straight && y >= -grow && y <= base + grow) return true;
    if (ax <= straight + R + grow && y >= R && y <= base - R) return true;
    if (Math.hypot(ax - straight, y - R) <= R + grow || Math.hypot(ax - straight, y - (base - R)) <= R + grow) return true;
    return bumps.some((b) => Math.hypot(x - b.x, y - b.y) <= b.r + grow);
  };
}

/** The silhouette as a polygon: rays from inside the base out to the edge of the union of its rounded base and bumps. */
function trace(inside: (x: number, y: number) => boolean, c: Pt2, maxR: number, n = 360): Pt2[] {
  const pts: Pt2[] = [];
  const step = maxR / 160;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let r = maxR;
    while (r > 0 && !inside(c[0] + dx * r, c[1] + dy * r)) r -= step;
    let lo = Math.max(0, r);
    let hi = r + step;
    for (let k = 0; k < 14; k++) {
      const m = (lo + hi) / 2;
      if (inside(c[0] + dx * m, c[1] + dy * m)) lo = m;
      else hi = m;
    }
    pts.push([r3(c[0] + dx * lo), r3(c[1] + dy * lo)]);
  }
  return pts;
}

export type CloudInput = { tiles: { assetId: string; name: string; category: AssetCategory }[]; signText: string; home: string[] | null };
/**
 * Layout options: tiles in one row or two (staggered, so lines to the back row pass between the front tiles); the
 * home tile beside the cloud or below it (on the side away from the incoming line); the sign's text size; and how
 * big the bumps are.
 */
export type CloudOptions = { rows?: 1 | 2; home?: 'side' | 'below'; homeSide?: 1 | -1; signFont?: number; bumps?: number; /** No sign plate (the 2D plan titles the area like every other). */ sign?: boolean };

/** Builds the cloud: tiles evenly spaced, the cloud sized round them and its sign, bumps along the top. */
export function cloudShape(input: CloudInput, opts: CloudOptions = {}): CloudShape {
  const n = input.tiles.length;
  const rows = n > 1 && opts.rows === 2 ? 2 : 1;
  const tileW = n <= 3 || rows === 2 ? 3.2 : n <= 6 ? 2.9 : 2.5;
  const pitch = tileW + GAP;
  // Back row first (more tiles), front row staggered by half a tile so its gaps line up with the back row's tiles.
  const back = rows === 2 ? Math.ceil(n / 2) : n;
  const front = n - back;
  const shift = rows === 2 && front === back ? pitch / 4 : 0;
  const slots: { x: number; row: number }[] = [];
  for (let i = 0; i < back; i++) slots.push({ x: (i - (back - 1) / 2) * pitch - shift, row: rows - 1 });
  for (let j = 0; j < front; j++) slots.push({ x: (j - (front - 1) / 2) * pitch + (front === back ? pitch / 2 : 0) - shift, row: 0 });
  const tilesW = n ? Math.max(...slots.map((t) => t.x + tileW / 2)) - Math.min(...slots.map((t) => t.x - tileW / 2)) : 0;

  const withSign = opts.sign !== false;
  let size = opts.signFont ?? 0.55;
  while (size > 0.3 && textWidth(input.signText, size) + 0.8 > SIGN_MAX_W) size -= 0.02;
  const text = withSign ? fitText(input.signText, size, SIGN_MAX_W - 0.8) : '';
  const signW = withSign ? textWidth(text, size) + 0.8 : 0;

  const base = TILE_Y + rows * TILE_H + (rows - 1) * ROW_GAP + 0.9;
  const corner = Math.min(base / 2, 2.05);
  const inner = Math.max(tilesW + 1.4, withSign ? signW + 2.6 : 0, 4);
  const straight = inner / 2;
  const w = inner + corner * 2;

  // Bumps along the top, biggest in the middle, alternating a little so it reads as a cloud at any width.
  const unit = Math.min(base, 4.1) * (opts.bumps ?? 1);
  const k = Math.max(2, Math.min(9, Math.round(inner / (unit * 0.95)) + 1));
  const bumps: Bump[] = Array.from({ length: k }, (_, i) => ({
    x: r3(-straight + (2 * straight * i) / (k - 1)),
    y: r3(base - unit * 0.18),
    r: r3(unit * (0.46 + 0.22 * Math.sin((Math.PI * (i + 0.5)) / k)) * (i % 2 ? 0.9 : 1)),
  }));
  const inside = insideFn(straight, base, corner, bumps, 0);
  const outline = trace(inside, [0, base * 0.5], w + unit);

  // Front row first in the list (so tiles read left to right, front then back, in the company's order).
  const order = slots.slice().sort((a, b) => a.row - b.row || a.x - b.x);
  const tiles: CloudTile[] = input.tiles.map((t, i) => ({
    assetId: t.assetId,
    name: t.name,
    label: shortServiceName(t.name),
    icon: serviceIcon(t.name, t.category),
    x: r3(order[i]!.x),
    y: r3(TILE_Y + order[i]!.row * (TILE_H + ROW_GAP)),
    w: tileW,
    h: TILE_H,
  }));
  const sign: CloudSign = { text, x: 0, y: 0, w: r3(signW), h: withSign ? SIGN_H : 0, size: r3(size) };

  let home: HomeTile | null = null;
  if (input.home && input.home.length) {
    const side = opts.homeSide ?? 1;
    const belowX = side * (straight - HOME_W / 2 - 0.2);
    if (opts.home === 'below' && Math.abs(belowX) - HOME_W / 2 >= signW / 2 + 0.3) {
      const top = -0.8;
      home = { label: 'Home & mobile', names: input.home, x: r3(belowX), y: r3(top - TILE_H), w: HOME_W, h: TILE_H, link: [[r3(belowX), 0], [r3(belowX), top]] };
    } else {
      const linkY = TILE_Y + TILE_H / 2;
      let xr = w / 2 + 2;
      while (xr > 0 && !inside(side * xr, linkY)) xr -= 0.02;
      const cx = side * (xr + 0.9 + HOME_W / 2);
      home = { label: 'Home & mobile', names: input.home, x: r3(cx), y: TILE_Y, w: HOME_W, h: TILE_H, link: [[r3(side * (xr - 0.05)), linkY], [r3(cx - (side * HOME_W) / 2), linkY]] };
    }
  }

  const xs = outline.map((p) => p[0]);
  const ys = outline.map((p) => p[1]);
  const bbox = {
    x0: Math.min(...xs, -signW / 2, home ? home.x - home.w / 2 : Infinity),
    x1: Math.max(...xs, signW / 2, home ? home.x + home.w / 2 : -Infinity),
    y0: Math.min(...ys, -sign.h / 2, home ? home.y : Infinity),
    y1: Math.max(...ys),
  };
  return { w, base, corner, straight, outline, bumps, tiles, busY: BUS_Y, sign, home, bbox };
}

/** The silhouette grown by `grow` all round (the border drawn behind the cloud). */
export function outlineOf(shape: CloudShape, grow: number): Pt2[] {
  return trace(insideFn(shape.straight, shape.base, shape.corner, shape.bumps, grow), [0, shape.base * 0.5], shape.w + grow * 2 + Math.max(...shape.bumps.map((b) => b.r)));
}

/** Where the incoming line meets the cloud's bottom edge: below the router if it can be, never under the sign. */
export function entryX(shape: CloudShape, localX: number): number {
  const clear = shape.sign.w ? shape.sign.w / 2 + 0.5 : 0.5;
  let x = Math.max(-shape.straight + 0.3, Math.min(shape.straight - 0.3, localX));
  if (Math.abs(x) < clear) x = (x > 0 ? 1 : -1) * clear;
  // Never on the home tile's side when it hangs below the cloud.
  const h = shape.home;
  if (h && h.link[0][1] === 0 && Math.sign(x) === Math.sign(h.x)) x = -Math.sign(h.x) * Math.max(clear, Math.min(shape.straight - 0.3, Math.abs(x)));
  return r3(x);
}

/** The path on the cloud's face from the entry point to a tile: up to the bus, along it, up to the tile. */
export function facePath(shape: CloudShape, tile: CloudTile, ex: number): Pt2[] {
  const pts: Pt2[] = [
    [ex, 0],
    [ex, shape.busY],
    [tile.x, shape.busY],
    [tile.x, tile.y],
  ];
  return pts.filter((p, i) => i === 0 || Math.abs(p[0] - pts[i - 1]![0]) + Math.abs(p[1] - pts[i - 1]![1]) > 1e-6);
}

// ---- Placement on the 2D plan ---------------------------------------------------------------------------------------

export type PlanPlacement = { ox: number; oz: number; s: number };

/** Scales the whole cloud (with its sign and home tile) to fit inside the zone's rectangle, centred. */
export function planPlacement(shape: CloudShape, rect: Rect): PlanPlacement {
  const { x0, x1, y0, y1 } = shape.bbox;
  const s = Math.max(0.2, Math.min(1.1, (rect.w - 0.8) / (x1 - x0), (rect.d - 0.8) / (y1 - y0)));
  return { ox: r3(rect.x + rect.w / 2 - ((x0 + x1) / 2) * s), oz: r3(rect.z + rect.d / 2 + ((y0 + y1) / 2) * s), s: r3(s) };
}

export function planPoint(p: PlanPlacement, x: number, y: number): Pt2 {
  return [r3(p.ox + x * p.s), r3(p.oz - y * p.s)];
}

/** A local box (centre x, bottom y, width, height) as a plan rectangle. */
export function planBox(p: PlanPlacement, cx: number, y: number, w: number, h: number): Rect {
  return { x: r3(p.ox + (cx - w / 2) * p.s), z: r3(p.oz - (y + h) * p.s), w: r3(w * p.s), d: r3(h * p.s) };
}

// ---- Placement in the 3D scene --------------------------------------------------------------------------------------

/** How far the cloud leans back from upright, so its face looks up towards the default camera. */
export const CLOUD_TILT = 0.6;
/** Thickness of the cloud body and its bevel; the face (where tiles, sign and lines sit) is just in front. */
export const CLOUD_DEPTH = 0.35;
export const CLOUD_BEVEL = 0.08;

export type ScenePlacement = {
  /** Middle of the cloud's bottom edge (back face) in the world. */
  cx: number;
  y0: number;
  z0: number;
  tilt: number;
  /** Local z of the cloud's front face. */
  face: number;
  /** Height the incoming line runs at before it rises to the cloud (above the walls, under the sign). */
  runY: number;
  box: { min: Vec3; max: Vec3 };
};

/** Above the back of the building, centred on it, leaning back. */
export function scenePlacement(shape: CloudShape, building: Rect): ScenePlacement {
  const sc = { cx: r3(building.x + building.w / 2), y0: 4.1, z0: r3(building.z - 1.0), tilt: CLOUD_TILT, face: CLOUD_DEPTH + CLOUD_BEVEL + 0.04, runY: 3.0 };
  const corners: Vec3[] = [];
  for (const x of [shape.bbox.x0, shape.bbox.x1]) for (const y of [shape.bbox.y0, shape.bbox.y1]) for (const zl of [-CLOUD_BEVEL, sc.face + 0.2]) corners.push(scenePointRaw(sc, x, y, zl));
  const min: Vec3 = [Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1])), Math.min(...corners.map((c) => c[2]))];
  const max: Vec3 = [Math.max(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[2]))];
  return { ...sc, box: { min, max } };
}

function scenePointRaw(sc: Pick<ScenePlacement, 'cx' | 'y0' | 'z0' | 'tilt'>, x: number, y: number, zl: number): Vec3 {
  const c = Math.cos(sc.tilt);
  const s = Math.sin(sc.tilt);
  return [r3(sc.cx + x), r3(sc.y0 + y * c + zl * s), r3(sc.z0 - y * s + zl * c)];
}

/** A point on the cloud (local x, y; z out of its face, default on the face) in world coordinates. */
export function scenePoint(sc: ScenePlacement, x: number, y: number, zl = sc.face): Vec3 {
  return scenePointRaw(sc, x, y, zl);
}

// ---- The whole design ---------------------------------------------------------------------------------------------------

export type CloudDesign = {
  /** The first cloud zone (its sign); every cloud zone's devices are tiles on the one cloud. */
  zoneId: string;
  zoneIds: string[];
  /** The 2D plan's cloud (arranged to fill the zone's rectangle) and where its incoming line meets it. */
  plan: { shape: CloudShape; place: PlanPlacement; entry: number };
  /** The 3D scene's cloud (one row of tiles, above the building). */
  scene: { shape: CloudShape; place: ScenePlacement; entry: number };
};

/**
 * The plan's cloud: whichever arrangement (one or two rows; home tile beside or below) comes out biggest in the
 * zone's rectangle, so text stays as readable as the space allows.
 */
export function planCloud(input: CloudInput, rect: Rect, homeSide: 1 | -1): { shape: CloudShape; place: PlanPlacement } {
  let best: { shape: CloudShape; place: PlanPlacement } | null = null;
  for (const rows of [1, 2] as const)
    for (const home of ['side', 'below'] as const) {
      const shape = cloudShape(input, { rows, home, homeSide, sign: false, bumps: 0.85 });
      const place = planPlacement(shape, rect);
      if (!best || place.s > best.place.s + 1e-6) best = { shape, place };
    }
  return best!;
}

/**
 * A line to a cloud service in the scene, in two parts: from the router (or a field sensor) straight up to just above
 * the walls, back along the building to below the cloud's entry point (`ground`); then up onto the cloud's face, along
 * the bus and up to the tile (`face`, drawn in the group that floats with the cloud). Null if `toId` isn't on the cloud.
 */
export function cloudPath3d(layout: FactoryLayout, fromId: string, toId: string): { ground: Vec3[]; face: Vec3[] } | null {
  const c = layout.cloud;
  if (!c || layout.view !== 'scene') return null;
  const { shape, place: sc, entry } = c.scene;
  const tile = shape.tiles.find((t) => t.assetId === toId);
  const from = layout.assets.find((a) => a.assetId === fromId);
  const van = from ? undefined : layout.suppliers.find((s) => s.supplierId === fromId);
  if (!tile || (!from && !van)) return null;
  const bottom = scenePoint(sc, entry, 0, sc.face + 0.02);
  const start: Vec3 = from ? [from.position[0], from.position[1] + (from.category === 'Network' ? 1.9 : 1.4), from.position[2]] : [van!.position[0], 1.2, van!.position[2]];
  const ground: Vec3[] = [start, [start[0], sc.runY, start[2]], [start[0], sc.runY, bottom[2]], [bottom[0], sc.runY, bottom[2]]];
  const face: Vec3[] = [[bottom[0], sc.runY - 0.2, bottom[2]], ...facePath(shape, tile, entry).map(([x, y]) => scenePoint(sc, x, y, sc.face + 0.02))];
  const clean = (pts: Vec3[]) => pts.filter((p, i) => i === 0 || Math.abs(p[0] - pts[i - 1]![0]) + Math.abs(p[1] - pts[i - 1]![1]) + Math.abs(p[2] - pts[i - 1]![2]) > 1e-4);
  return { ground: clean(ground), face: clean(face) };
}
