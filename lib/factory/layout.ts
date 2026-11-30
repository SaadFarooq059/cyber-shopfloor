/**
 * Factory layout (SPEC §16): turns any company model into positions for the 3D scene and the
 * 2D floor plan. Pure and deterministic, so both views always agree.
 *
 * Coordinates are world units on the ground plane: x to the right, z towards the viewer, y up.
 */
import type { Company, Zone } from '@/lib/schema/company';
import type { AssetCategory, ZoneType } from '@/lib/schema/common';
import { cloudShape, entryX, planBox, planCloud, remoteAssets, scenePlacement, scenePoint, type CloudDesign } from './cloud';
import { zoneTitle } from './routing';

export const WORLD_W = 48;
export const WORLD_D = 36;
export const CLOUD_HEIGHT = 9;

export type Rect = { x: number; z: number; w: number; d: number };
export type ZoneKind = 'floor' | 'cloud' | 'field';
export type Vec3 = [number, number, number];

export type ZoneLayout = {
  zoneId: string;
  type: ZoneType;
  name: string;
  kind: ZoneKind;
  rect: Rect;
  elevation: number;
};
export type AssetLayout = { assetId: string; zoneId: string; category: AssetCategory; position: Vec3 };
export type PersonLayout = { personId: string; zoneId: string; position: Vec3 };
export type SupplierLayout = { supplierId: string; position: Vec3; links: { assetId: string; to: Vec3 }[] };

export type FactoryLayout = {
  zones: ZoneLayout[];
  assets: AssetLayout[];
  people: PersonLayout[];
  suppliers: SupplierLayout[];
  /** Bounding box of the floor (building) zones. */
  building: Rect;
  /** Bounding box of everything on the ground, including vans. */
  bounds: Rect;
  autoLayout: boolean;
  /** The cloud pictogram (both views), when the company has a cloud zone. */
  cloud: CloudDesign | null;
  /** Which view the positions are for: the 2D plan, or the 3D scene (cloud services on the floating cloud). */
  view: LayoutView;
};

export type LayoutView = 'plan' | 'scene';

export function zoneKind(type: ZoneType): ZoneKind {
  return type === 'cloud' ? 'cloud' : type === 'field' ? 'field' : 'floor';
}

type PctRect = { x: number; y: number; w: number; h: number };

function toWorld(m: PctRect): Rect {
  return { x: (m.x / 100) * WORLD_W - WORLD_W / 2, z: (m.y / 100) * WORLD_D - WORLD_D / 2, w: (m.w / 100) * WORLD_W, d: (m.h / 100) * WORLD_D };
}

/** Splits a band into `n` equal cells laid out in a grid. */
function grid(n: number, band: PctRect, gap = 3): PctRect[] {
  if (n === 0) return [];
  const cols = Math.ceil(Math.sqrt(n * (band.w / band.h)));
  const rows = Math.ceil(n / cols);
  const cw = (band.w - gap * (cols - 1)) / cols;
  const ch = (band.h - gap * (rows - 1)) / rows;
  return Array.from({ length: n }, (_, i) => ({
    x: band.x + (i % cols) * (cw + gap),
    y: band.y + Math.floor(i / cols) * (ch + gap),
    w: cw,
    h: ch,
  }));
}

/** Zone rectangles in % of the canvas: from `map` when every zone has one, otherwise auto-laid out. */
export function zoneRects(zones: Zone[]): { rects: Map<string, PctRect>; auto: boolean } {
  const rects = new Map<string, PctRect>();
  if (zones.every((z) => z.map)) {
    zones.forEach((z) => rects.set(z.id, z.map as PctRect));
    return { rects, auto: false };
  }
  // Auto-layout: cloud row at the back (floats), building in the middle, field strip at the front.
  const of = (k: ZoneKind) => zones.filter((z) => zoneKind(z.type) === k);
  const place = (list: Zone[], band: PctRect, rowOnly = false) => {
    const cells = rowOnly ? list.map((_, i) => rowCell(i, list.length, band)) : grid(list.length, band);
    list.forEach((z, i) => rects.set(z.id, cells[i] as PctRect));
  };
  place(of('cloud'), { x: 4, y: 2, w: 92, h: 16 }, true);
  place(of('floor'), { x: 4, y: 22, w: 92, h: 54 });
  place(of('field'), { x: 4, y: 80, w: 92, h: 16 }, true);
  return { rects, auto: true };
}

function rowCell(i: number, n: number, band: PctRect): PctRect {
  const gap = 3;
  const w = (band.w - gap * (n - 1)) / n;
  return { x: band.x + i * (w + gap), y: band.y, w, h: band.h };
}

function bbox(rects: Rect[]): Rect | null {
  if (!rects.length) return null;
  const minX = Math.min(...rects.map((r) => r.x));
  const minZ = Math.min(...rects.map((r) => r.z));
  const maxX = Math.max(...rects.map((r) => r.x + r.w));
  const maxZ = Math.max(...rects.map((r) => r.z + r.d));
  return { x: minX, z: minZ, w: maxX - minX, d: maxZ - minZ };
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.d && b.z < a.z + a.d;
}

/** Evenly spaced points in a rectangle (grid, row-major). */
function spread(n: number, r: Rect, y: number): Vec3[] {
  if (n === 0) return [];
  const cols = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * (r.w / Math.max(r.d, 0.1))))));
  const rows = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, i) => {
    const c = i % cols;
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols; // centre a short last row
    const cw = r.w / inRow;
    return [r.x + cw * (c + 0.5), y, r.z + (r.d / rows) * (row + 0.5)] as Vec3;
  });
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const roundV = (v: Vec3): Vec3 => [r2(v[0]), r2(v[1]), r2(v[2])];

/**
 * Positions for every zone, device, person and van. The plan and the scene agree everywhere except the cloud zone:
 * on the plan its services are tiles in the zone's rectangle; in the scene they're tiles on the cloud standing above
 * the back of the building (and the zone's rectangle becomes the cloud's footprint).
 */
export function buildLayout(company: Company, view: LayoutView = 'plan'): FactoryLayout {
  const { rects, auto } = zoneRects(company.zones);
  const zones: ZoneLayout[] = company.zones.map((z) => {
    const kind = zoneKind(z.type);
    return { zoneId: z.id, type: z.type, name: z.name, kind, rect: toWorld(rects.get(z.id) as PctRect), elevation: kind === 'cloud' ? CLOUD_HEIGHT : 0 };
  });

  const building = bbox(zones.filter((z) => z.kind === 'floor').map((z) => z.rect)) ?? { x: -WORLD_W / 4, z: -WORLD_D / 4, w: WORLD_W / 2, d: WORLD_D / 2 };

  // Field zones sit outside the building: push any that overlap it to the front.
  let frontZ = building.z + building.d + 2;
  for (const z of zones) {
    if (z.kind === 'field' && overlaps(z.rect, building)) {
      z.rect = { ...z.rect, z: frontZ };
      frontZ += z.rect.d + 1;
    }
  }

  const assets: AssetLayout[] = [];
  const people: PersonLayout[] = [];
  for (const z of zones) {
    const pad = Math.min(1, z.rect.w * 0.12, z.rect.d * 0.12);
    const inner: Rect = { x: z.rect.x + pad, z: z.rect.z + pad, w: z.rect.w - 2 * pad, d: z.rect.d - 2 * pad };
    const zoneAssets = company.assets.filter((a) => a.zoneId === z.zoneId);
    const zonePeople = company.people.filter((p) => p.zoneId === z.zoneId);
    const hasPeopleRow = zonePeople.length > 0 && zoneAssets.length > 0;
    const assetArea: Rect = hasPeopleRow ? { ...inner, d: inner.d * 0.7 } : inner;
    const peopleArea: Rect = hasPeopleRow ? { ...inner, z: inner.z + inner.d * 0.72, d: inner.d * 0.28 } : inner;
    spread(zoneAssets.length, assetArea, z.elevation).forEach((p, i) => {
      const a = zoneAssets[i];
      if (a) assets.push({ assetId: a.id, zoneId: z.zoneId, category: a.category, position: roundV(p) });
    });
    spread(zonePeople.length, peopleArea, z.elevation).forEach((p, i) => {
      const person = zonePeople[i];
      // Without a separate row, nudge people off the asset grid points.
      if (person) people.push({ personId: person.id, zoneId: z.zoneId, position: roundV(hasPeopleRow ? p : [p[0] + 0.9, p[1], p[2] + 0.9]) });
    });
  }

  // Suppliers: vans along the left edge of the site, with links to the assets they access.
  const assetPos = new Map(assets.map((a) => [a.assetId, a.position]));
  const groundRects = zones.filter((z) => z.kind !== 'cloud').map((z) => z.rect);
  const ground = bbox(groundRects) ?? building;
  const vanX = ground.x - 4;
  const n = company.suppliers.length;
  const span = Math.max(ground.d, n * 3);
  const suppliers: SupplierLayout[] = company.suppliers.map((s, i) => {
    const position = roundV([vanX, 0, ground.z + (span / n) * (i + 0.5)]);
    const links = s.assetIds.flatMap((id) => {
      const to = assetPos.get(id);
      return to ? [{ assetId: id, to }] : [];
    });
    return { supplierId: s.id, position, links };
  });

  const vanRects = suppliers.map((s) => ({ x: s.position[0] - 1.5, z: s.position[2] - 1.5, w: 3, d: 3 }));
  const cloud = cloudDesign(company, zones, assets, building);
  if (cloud) placeCloud(cloud, view, zones, assets, people, company);
  // The scene frames the ground; the cloud above the building is added to the camera's view separately.
  const all = [...zones.filter((z) => view === 'plan' || z.kind !== 'cloud').map((z) => z.rect), ...vanRects];
  const bounds = bbox(all) ?? building;
  return { zones, assets, people, suppliers, building, bounds, autoLayout: auto, cloud, view };
}

/** The site router (first network device in an office, else the first one anywhere): the cloud's line comes from it. */
function routerX(company: Company, assets: AssetLayout[]): number | undefined {
  const office = new Set(company.zones.filter((z) => z.type === 'office').map((z) => z.id));
  const net = assets.filter((a) => a.category === 'Network');
  return (net.find((a) => office.has(a.zoneId)) ?? net[0])?.position[0];
}

function cloudDesign(company: Company, zones: ZoneLayout[], assets: AssetLayout[], building: Rect): CloudDesign | null {
  const cloudZones = zones.filter((z) => z.kind === 'cloud');
  const first = cloudZones[0];
  if (!first) return null;
  const ids = new Set(cloudZones.map((z) => z.zoneId));
  const index = zones.indexOf(first);
  const tiles = company.assets.filter((a) => ids.has(a.zoneId)).map((a) => ({ assetId: a.id, name: a.name, category: a.category }));
  const home = remoteAssets(company, ids).map((a) => a.name);
  const input = { tiles, signText: `${String(index + 1).padStart(2, '0')} ${first.name.toUpperCase()}`, home: home.length ? home : null };
  const rx = routerX(company, assets);
  // The home tile goes on the side away from the router (where the incoming line arrives).
  const away = (centre: number): 1 | -1 => (rx === undefined || rx <= centre ? 1 : -1);
  // On the plan the area keeps its title in the top corner, like every other area; the cloud fills the rest of the
  // area, below the title or beside it, whichever leaves it bigger.
  const r = first.rect;
  const t = zoneTitle(first, index).box;
  const below: Rect = { x: r.x, z: t.z + t.d + 0.1, w: r.w, d: r.z + r.d - (t.z + t.d + 0.1) };
  const beside: Rect = { x: t.x + t.w + 0.3, z: r.z, w: r.x + r.w - (t.x + t.w + 0.3), d: r.d };
  const options = [below, beside].filter((q) => q.w > 2 && q.d > 2).map((q) => planCloud(input, q, away(q.x + q.w / 2)));
  const plan = options.reduce((best, o) => (o.place.s > best.place.s + 1e-6 ? o : best), options[0] ?? planCloud(input, r, away(r.x + r.w / 2)));
  const sceneShape = cloudShape(input, { rows: 1, home: 'side', homeSide: away(building.x + building.w / 2) });
  const place = scenePlacement(sceneShape, building);
  return {
    zoneId: first.zoneId,
    zoneIds: [...ids],
    plan: { ...plan, entry: entryX(plan.shape, rx === undefined ? -Infinity : (rx - plan.place.ox) / plan.place.s) },
    scene: { shape: sceneShape, place, entry: entryX(sceneShape, rx === undefined ? -Infinity : rx - place.cx) },
  };
}

/** Puts the cloud zone's devices on their tiles, and gives the zone its sign (plan) or the cloud's footprint (scene). */
function placeCloud(cloud: CloudDesign, view: LayoutView, zones: ZoneLayout[], assets: AssetLayout[], people: PersonLayout[], company: Company): void {
  const plan = cloud.plan.place;
  const scene = cloud.scene.place;
  const planTiles = new Map(cloud.plan.shape.tiles.map((t) => [t.assetId, t]));
  const sceneTiles = new Map(cloud.scene.shape.tiles.map((t) => [t.assetId, t]));
  for (const a of assets) {
    const t = (view === 'plan' ? planTiles : sceneTiles).get(a.assetId);
    if (!t) continue;
    if (view === 'plan') {
      const b = planBox(plan, t.x, t.y, t.w, t.h);
      a.position = roundV([b.x + b.w / 2, a.position[1], b.z + b.d / 2]);
    } else a.position = scenePoint(scene, t.x, t.y + t.h, scene.face + 0.05);
  }
  if (view === 'plan') return;
  const { min, max } = scene.box;
  for (const z of zones) {
    if (z.kind !== 'cloud') continue;
    z.rect = { x: min[0], z: min[2], w: max[0] - min[0], d: max[2] - min[2] };
    z.elevation = r2((min[1] + max[1]) / 2);
  }
  // People listed in a cloud zone (home workers) stand on the yard behind the building, under the cloud.
  const here = people.filter((p) => cloud.zoneIds.includes(p.zoneId));
  here.forEach((p, i) => {
    p.position = roundV([scene.cx - (here.length - 1) * 0.7 + i * 1.4, 0, scene.z0 - 0.6]);
  });
  void company;
}

export function rectCenter(r: Rect): [number, number] {
  return [r.x + r.w / 2, r.z + r.d / 2];
}
