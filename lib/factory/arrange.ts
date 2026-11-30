/**
 * How each device looks and fits in the 3D factory: which model (from its name and category), how many units
 * ("Finance PCs (x3)" shows three desks), how they're arranged round the device's spot, and a scale so every cluster
 * fits the space its area gives it. Also decorative props (desks, racking, pallets…) that fill empty floor so areas
 * don't look bare. Pure and deterministic; the 2D plan keeps using the device's single spot.
 */
import type { Company } from '@/lib/schema/company';
import type { AssetCategory } from '@/lib/schema/common';
import type { FactoryLayout, Rect, ZoneLayout } from './layout';

export type ModelKey =
  | 'desktop'
  | 'laptopDesk'
  | 'workstation'
  | 'kiosk'
  | 'till'
  | 'printerPc'
  | 'cncSaw'
  | 'weldCell'
  | 'oven'
  | 'mixer'
  | 'machine'
  | 'rack'
  | 'remoteBox'
  | 'tabletDock'
  | 'handheldDock'
  | 'serviceMail'
  | 'serviceErp'
  | 'serviceWeb'
  | 'service'
  | 'sensorPost'
  | 'chillerSensor';

export type PropKey = 'officeDesk' | 'filing' | 'plant' | 'bench' | 'toolCart' | 'panelStack' | 'steelRack' | 'palletRack' | 'pallet' | 'cabin' | 'fencePost';

/** Footprint (width x along x, depth along z) and height of one unit at scale 1, in metres (1 world unit ≈ 1 m). */
export const FOOTPRINT: Record<ModelKey, { w: number; d: number; h: number }> = {
  desktop: { w: 1.4, d: 0.9, h: 1.3 },
  laptopDesk: { w: 1.2, d: 0.8, h: 1.0 },
  workstation: { w: 1.7, d: 1.0, h: 1.4 },
  kiosk: { w: 0.8, d: 0.7, h: 1.6 },
  till: { w: 1.3, d: 0.7, h: 1.2 },
  printerPc: { w: 1.8, d: 0.9, h: 1.3 },
  cncSaw: { w: 4.2, d: 2.2, h: 1.9 },
  weldCell: { w: 3.2, d: 2.6, h: 2.2 },
  oven: { w: 4.6, d: 1.8, h: 1.8 },
  mixer: { w: 1.8, d: 1.6, h: 2.0 },
  machine: { w: 2.4, d: 1.8, h: 2.0 },
  rack: { w: 0.9, d: 0.9, h: 2.1 },
  remoteBox: { w: 0.7, d: 0.6, h: 1.7 },
  tabletDock: { w: 1.2, d: 0.6, h: 1.1 },
  handheldDock: { w: 1.1, d: 0.6, h: 1.1 },
  serviceMail: { w: 1.6, d: 1.2, h: 1.1 },
  serviceErp: { w: 1.6, d: 1.2, h: 1.6 },
  serviceWeb: { w: 1.6, d: 1.2, h: 1.2 },
  service: { w: 1.6, d: 1.2, h: 1.1 },
  sensorPost: { w: 0.5, d: 0.5, h: 1.8 },
  chillerSensor: { w: 1.6, d: 1.0, h: 2.0 },
};

export const PROP_FOOTPRINT: Record<PropKey, { w: number; d: number }> = {
  officeDesk: { w: 1.4, d: 1.4 },
  filing: { w: 0.6, d: 0.6 },
  plant: { w: 0.6, d: 0.6 },
  bench: { w: 2.0, d: 0.9 },
  toolCart: { w: 0.8, d: 0.6 },
  panelStack: { w: 2.4, d: 1.3 },
  steelRack: { w: 3.0, d: 1.0 },
  palletRack: { w: 3.2, d: 1.1 },
  pallet: { w: 1.2, d: 1.0 },
  cabin: { w: 3.0, d: 2.4 },
  fencePost: { w: 0.2, d: 0.2 },
};

const KEYWORDS: [RegExp, ModelKey][] = [
  [/\btill|\bpos\b|point of sale/i, 'till'],
  [/label|print/i, 'printerPc'],
  [/work ?order|shop.?floor|kiosk|terminal/i, 'kiosk'],
  [/\bcad\b|workstation|design/i, 'workstation'],
  [/laptop|notebook/i, 'laptopDesk'],
  [/weld/i, 'weldCell'],
  [/oven|furnace|kiln/i, 'oven'],
  [/mixer|blender|dough/i, 'mixer'],
  [/saw|router table|cutting/i, 'cncSaw'],
  [/vendor|remote (access|support)|modem|4g|lte/i, 'remoteBox'],
  [/tablet|ipad/i, 'tabletDock'],
  [/handheld|scanner|picking|phone/i, 'handheldDock'],
  [/e-?mail|mail|office suite|files/i, 'serviceMail'],
  [/\berp\b|accounts|finance system|database|server/i, 'serviceErp'],
  [/portal|website|web|shop|ordering/i, 'serviceWeb'],
  [/chill|fridge|freezer|cold/i, 'chillerSensor'],
];

const CATEGORY_DEFAULT: Record<AssetCategory, ModelKey> = { IT: 'desktop', OT: 'machine', Network: 'rack', Mobile: 'handheldDock', Cloud: 'service', IoT: 'sensorPost' };

const ALLOWED: Record<AssetCategory, ModelKey[]> = {
  IT: ['desktop', 'laptopDesk', 'workstation', 'kiosk', 'till', 'printerPc'],
  OT: ['cncSaw', 'weldCell', 'oven', 'mixer', 'machine'],
  Network: ['rack', 'remoteBox'],
  Mobile: ['tabletDock', 'handheldDock'],
  Cloud: ['serviceMail', 'serviceErp', 'serviceWeb', 'service'],
  IoT: ['sensorPost', 'chillerSensor'],
};

/** The model for a device: the first keyword that suits its category, else the category's default. */
export function modelFor(name: string, category: AssetCategory): ModelKey {
  for (const [re, key] of KEYWORDS) if (re.test(name) && ALLOWED[category].includes(key)) return key;
  return CATEGORY_DEFAULT[category];
}

/** "Finance PCs (x3)" → 3; otherwise 1. Capped so a "(x200)" asset still draws a sensible cluster. */
export function unitCount(name: string, cap = 6): number {
  const m = /\(x\s*(\d+)\)/i.exec(name);
  return m ? Math.max(1, Math.min(cap, Number(m[1]))) : 1;
}

export type Unit = { x: number; z: number; rotY: number };
export type Arranged = {
  assetId: string;
  model: ModelKey;
  units: Unit[];
  /** Scale applied to every unit. */
  scale: number;
  /** Half-size of the whole cluster on the ground (for rings, brackets, hit boxes). */
  half: [number, number];
  /** Height of the cluster's tallest point, for labels. */
  height: number;
  /** The extra units beyond the cap, if any ("12 laptops" draws 6 and says so). */
  hidden: number;
};

/** Cell each device gets in its area: the gap to its nearest neighbour in the layout grid, and the area's edges. */
function cellFor(layout: FactoryLayout, assetId: string): { w: number; d: number } {
  const a = layout.assets.find((x) => x.assetId === assetId)!;
  const zone = layout.zones.find((z) => z.zoneId === a.zoneId)!;
  const others = layout.assets.filter((x) => x.zoneId === a.zoneId && x.assetId !== assetId);
  let w = Math.min(a.position[0] - zone.rect.x, zone.rect.x + zone.rect.w - a.position[0]) * 2 - 0.8;
  let d = Math.min(a.position[2] - zone.rect.z, zone.rect.z + zone.rect.d - a.position[2]) * 2 - 0.8;
  for (const o of others) {
    const dx = Math.abs(o.position[0] - a.position[0]);
    const dz = Math.abs(o.position[2] - a.position[2]);
    // Neighbours mostly to the side limit width; mostly ahead/behind limit depth.
    if (dx >= dz) w = Math.min(w, dx - 0.4);
    else d = Math.min(d, dz - 0.4);
  }
  return { w: Math.max(0.8, w), d: Math.max(0.8, d) };
}

export function arrangeAssets(company: Company, layout: FactoryLayout): Map<string, Arranged> {
  const out = new Map<string, Arranged>();
  const byId = new Map(company.assets.map((a) => [a.id, a]));
  for (const a of layout.assets) {
    const asset = byId.get(a.assetId);
    const name = asset?.name ?? '';
    const model = modelFor(name, a.category);
    const fp = FOOTPRINT[model];
    const total = Math.max(1, Number(/\(x\s*(\d+)\)/i.exec(name)?.[1] ?? 1));
    const n = unitCount(name);
    const cell = cellFor(layout, a.assetId);
    // Rows facing the viewer: desks side by side, then another row behind.
    const cols = n <= 3 ? n : Math.ceil(n / 2);
    const rows = Math.ceil(n / cols);
    const gap = 0.35;
    const clusterW = cols * fp.w + (cols - 1) * gap;
    const clusterD = rows * fp.d + (rows - 1) * (gap + 0.4);
    const scale = Math.max(0.35, Math.min(1, cell.w / clusterW, cell.d / clusterD));
    const units: Unit[] = [];
    for (let i = 0; i < n; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const inRow = r === rows - 1 ? n - r * cols : cols;
      const rowW = inRow * fp.w + (inRow - 1) * gap;
      const x = -rowW / 2 + fp.w / 2 + c * (fp.w + gap);
      const z = -clusterD / 2 + fp.d / 2 + r * (fp.d + gap + 0.4);
      units.push({ x: a.position[0] + x * scale, z: a.position[2] + z * scale, rotY: 0 });
    }
    out.set(a.assetId, { assetId: a.assetId, model, units, scale, half: [(clusterW * scale) / 2, (clusterD * scale) / 2], height: fp.h * scale, hidden: total - n });
  }
  return out;
}

export type PlacedProp = { model: PropKey; x: number; z: number; rotY: number; zoneId: string };

const ZONE_PROPS: Partial<Record<ZoneLayout['type'], PropKey[]>> = {
  office: ['officeDesk', 'officeDesk', 'filing', 'plant'],
  engineering: ['bench', 'toolCart', 'officeDesk', 'filing'],
  production: ['panelStack', 'steelRack', 'pallet', 'toolCart'],
  stores: ['palletRack', 'palletRack', 'pallet', 'pallet'],
};

/** Small deterministic hash (FNV-1a) so the same company always gets the same props. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Decorative props on free floor: a grid over each area, skipping cells near devices, people, the floor sign and
 * the front aisle. Never interactive and never in the 2D plan.
 */
export function fillerProps(layout: FactoryLayout, arranged: Map<string, Arranged>, max = 80): PlacedProp[] {
  const props: PlacedProp[] = [];
  for (const z of layout.zones) {
    const kinds = ZONE_PROPS[z.type];
    if (!kinds || z.kind !== 'floor') continue;
    const keepOut: Rect[] = [];
    for (const a of layout.assets.filter((x) => x.zoneId === z.zoneId)) {
      const ar = arranged.get(a.assetId);
      const [hw, hd] = ar?.half ?? [1, 1];
      keepOut.push({ x: a.position[0] - hw - 1.1, z: a.position[2] - hd - 1.1, w: hw * 2 + 2.2, d: hd * 2 + 2.2 });
    }
    for (const p of layout.people.filter((x) => x.zoneId === z.zoneId)) keepOut.push({ x: p.position[0] - 1.2, z: p.position[2] - 1.2, w: 2.4, d: 2.4 });
    // Floor sign at the front-left corner, and a clear aisle along the front edge.
    keepOut.push({ x: z.rect.x, z: z.rect.z + z.rect.d - 2.4, w: Math.min(z.rect.w, 8), d: 2.4 });
    keepOut.push({ x: z.rect.x, z: z.rect.z + z.rect.d - 1.4, w: z.rect.w, d: 1.4 });
    const step = 2.8;
    const margin = 1.1;
    for (let x = z.rect.x + margin + step / 2; x < z.rect.x + z.rect.w - margin - 0.6; x += step) {
      for (let zz = z.rect.z + margin + step / 2; zz < z.rect.z + z.rect.d - margin - 0.6; zz += step) {
        const h = hash(`${z.zoneId}:${x.toFixed(1)}:${zz.toFixed(1)}`);
        if (h % 5 === 0) continue; // leave some floor clear
        const model = kinds[h % kinds.length]!;
        const fp = PROP_FOOTPRINT[model];
        const rotY = (h >> 3) % 2 ? 0 : Math.PI / 2;
        const [fw, fd] = rotY ? [fp.d, fp.w] : [fp.w, fp.d];
        const box: Rect = { x: x - fw / 2, z: zz - fd / 2, w: fw, d: fd };
        if (box.x < z.rect.x + 0.5 || box.z < z.rect.z + 0.5 || box.x + box.w > z.rect.x + z.rect.w - 0.5 || box.z + box.d > z.rect.z + z.rect.d - 0.5) continue;
        if (keepOut.some((k) => box.x < k.x + k.w && k.x < box.x + box.w && box.z < k.z + k.d && k.z < box.z + box.d)) continue;
        props.push({ model, x, z: zz, rotY, zoneId: z.zoneId });
        if (props.length >= max) return props;
      }
    }
  }
  return props;
}
