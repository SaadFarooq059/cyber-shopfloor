/**
 * The site round the building in the 3D view (SPEC §16): a concrete yard, the road with a gate where supplier vans
 * park in marked bays, a car park and grass verges. Pure, derived from the layout, so it fits any company.
 */
import type { FactoryLayout, Rect } from './layout';

export type SiteExtras = {
  yard: Rect;
  road: Rect;
  /** Gate in the fence between the road and the yard (x, z) and the fence line's x. */
  gate: [number, number];
  fenceX: number;
  carPark: Rect;
  /** Car positions in the car park (x, z), facing along z. */
  cars: [number, number][];
  /** Parking bay lines for the vans: segments (x1, z1, x2, z2). */
  bayLines: [number, number, number, number][];
  /** Everything on the ground, for framing the camera. */
  extent: Rect;
};

function bbox(rects: Rect[]): Rect {
  const minX = Math.min(...rects.map((r) => r.x));
  const minZ = Math.min(...rects.map((r) => r.z));
  const maxX = Math.max(...rects.map((r) => r.x + r.w));
  const maxZ = Math.max(...rects.map((r) => r.z + r.d));
  return { x: minX, z: minZ, w: maxX - minX, d: maxZ - minZ };
}

export function siteExtras(layout: FactoryLayout): SiteExtras {
  const b = layout.building;
  const vanX = layout.suppliers[0]?.position[0] ?? b.x - 4;
  const field = layout.zones.filter((z) => z.kind === 'field').map((z) => z.rect);
  const fieldTop = field.length ? Math.min(...field.map((r) => r.z)) : Infinity;
  const ground = bbox([b, ...field, ...layout.suppliers.map((s) => ({ x: s.position[0] - 1.5, z: s.position[2] - 1.5, w: 3, d: 3 }))]);

  // Yard: from just past the vans to the right of the building, round the back and front, stopping short of the customer sites.
  const yardRight = b.x + b.w + 1.2;
  const yardBottom = Math.min(b.z + b.d + 1.6, fieldTop - 0.4);
  const fenceX = vanX - 1.9;
  const yard: Rect = { x: fenceX, z: Math.min(b.z, ground.z) - 1.6, w: yardRight - fenceX, d: Math.max(yardBottom, ground.z + ground.d) - (Math.min(b.z, ground.z) - 1.6) };
  const road: Rect = { x: fenceX - 4.2, z: ground.z - 10, w: 3.8, d: ground.d + 20 };
  const gate: [number, number] = [fenceX, b.z + b.d / 2 - 1.9];

  // Car park to the right of the building: rows of bays.
  const carPark: Rect = { x: yardRight + 1.4, z: b.z + 0.5, w: 7.2, d: Math.min(Math.max(8, b.d * 0.6), 14) };
  const cars: [number, number][] = [];
  const perRow = Math.floor(carPark.d / 2.6);
  for (let i = 0; i < perRow; i++) {
    if (i % 3 !== 1) cars.push([carPark.x + 1.6, carPark.z + 1.3 + i * 2.6]);
    if (i % 2 === 0) cars.push([carPark.x + carPark.w - 1.6, carPark.z + 1.3 + i * 2.6]);
  }

  // Van bays: a line either side of each van (vans are parked side-on, nose towards the building).
  const bayLines: [number, number, number, number][] = [];
  for (const s of layout.suppliers) {
    const [x, , z] = s.position;
    bayLines.push([x - 1.7, z - 1.35, x + 1.7, z - 1.35], [x - 1.7, z + 1.35, x + 1.7, z + 1.35]);
  }

  const extent = bbox([yard, { ...road, z: ground.z - 1, d: ground.d + 2 }, carPark, ...field]);
  return { yard, road, gate, fenceX, carPark, cars, bayLines, extent };
}

/** Where people arriving by car stand: the middle of the car park's aisle. */
export function carParkSpot(layout: FactoryLayout): [number, number, number] {
  const c = siteExtras(layout).carPark;
  return [c.x + c.w / 2, 0, c.z + c.d / 2];
}
