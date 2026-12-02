/**
 * Spot the hazards: where each inspection point goes in the company's own area (3D scene positions), from its
 * anchor in content/games/spot.json: next to the first device of a category in that area, at a named place in the
 * area, or at a supplier van. Points stay inside the area (vans excepted). Pure.
 */
import type { Company } from '@/lib/schema/company';
import type { Spot, SpotScene } from '@/lib/schema/games';
import type { FactoryLayout, Rect, Vec3 } from '@/lib/factory/layout';

export type PlacedSpot = { spot: Spot; position: Vec3 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function placeSpots(scene: SpotScene, company: Company, layout: FactoryLayout): { zoneId: string | null; rect: Rect | null; spots: PlacedSpot[] } {
  const zone = company.zones.find((z) => z.type === scene.zoneType);
  const zl = layout.zones.find((z) => z.zoneId === zone?.id);
  if (!zone || !zl) return { zoneId: null, rect: null, spots: [] };
  const r = zl.rect;
  const m = Math.min(1, r.w / 6, r.d / 6);
  const at = { entrance: [r.x + r.w / 2, r.z + r.d - m], back: [r.x + r.w / 2, r.z + m], left: [r.x + m, r.z + r.d / 2], right: [r.x + r.w - m, r.z + r.d / 2], centre: [r.x + r.w / 2, r.z + r.d / 2] } as const;
  const inZone = layout.assets.filter((a) => a.zoneId === zone.id);
  const spots = scene.spots.map((spot): PlacedSpot => {
    const [dx, dz] = spot.offset ?? [0, 0];
    const a = spot.anchor;
    let base: [number, number] = [at.centre[0], at.centre[1]];
    let free = false;
    if (a.kind === 'zone') base = [at[a.at][0], at[a.at][1]];
    else if (a.kind === 'asset') {
      const hit = inZone.find((x) => x.category === a.category) ?? inZone[0];
      if (hit) base = [hit.position[0], hit.position[2]];
    } else {
      const van = layout.suppliers[0];
      if (van) {
        base = [van.position[0], van.position[2]];
        free = true;
      } else base = [at.entrance[0], at.entrance[1]];
    }
    const x = base[0] + dx;
    const z = base[1] + dz;
    return { spot, position: free ? [x, 0, z] : [clamp(x, r.x + 0.4, r.x + r.w - 0.4), zl.elevation, clamp(z, r.z + 0.4, r.z + r.d - 0.4)] };
  });
  return { zoneId: zone.id, rect: r, spots };
}

/** A box around the area and every point in it (the van may be outside), for the camera. */
export function sceneBox(rect: Rect, spots: PlacedSpot[]): Rect & { y: number } {
  let x0 = rect.x;
  let z0 = rect.z;
  let x1 = rect.x + rect.w;
  let z1 = rect.z + rect.d;
  for (const s of spots) {
    x0 = Math.min(x0, s.position[0] - 1);
    x1 = Math.max(x1, s.position[0] + 1);
    z0 = Math.min(z0, s.position[2] - 1);
    z1 = Math.max(z1, s.position[2] + 1);
  }
  return { x: x0, z: z0, w: x1 - x0, d: z1 - z0, y: 0 };
}
