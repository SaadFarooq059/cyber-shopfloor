/**
 * Label placement for the 2D plan: each label tries spots round its anchor (below, above, right, left, then further
 * out) and takes the first that doesn't overlap a device, an area title, a van or a label already placed. Higher
 * priority labels are placed first. Pure and deterministic.
 */
import type { Rect } from './layout';

export type LabelRequest = {
  id: string;
  /** The thing the label belongs to (placed around this box). */
  anchor: Rect;
  w: number;
  h: number;
  priority: number;
};
export type PlacedLabel = { id: string; box: Rect; leader: boolean };

function overlaps(a: Rect, b: Rect, pad = 0.05): boolean {
  return a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.z < b.z + b.d + pad && b.z < a.z + a.d + pad;
}

export function placeLabels(requests: LabelRequest[], blockers: Rect[], bounds?: Rect): PlacedLabel[] {
  const placed: PlacedLabel[] = [];
  const taken: Rect[] = [...blockers];
  const sorted = [...requests].sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));
  for (const r of sorted) {
    const { anchor: a, w, h } = r;
    const cx = a.x + a.w / 2;
    const cz = a.z + a.d / 2;
    const gap = 0.15;
    const spots: Rect[] = [
      { x: cx - w / 2, z: a.z + a.d + gap, w, d: h }, // below
      { x: cx - w / 2, z: a.z - gap - h, w, d: h }, // above
      { x: a.x + a.w + gap, z: cz - h / 2, w, d: h }, // right
      { x: a.x - gap - w, z: cz - h / 2, w, d: h }, // left
    ];
    // Then stacked further below and above.
    for (let k = 1; k <= 6; k++) {
      spots.push({ x: cx - w / 2, z: a.z + a.d + gap + k * (h + 0.1), w, d: h });
      spots.push({ x: cx - w / 2, z: a.z - gap - h - k * (h + 0.1), w, d: h });
    }
    const inBounds = (s: Rect) => !bounds || (s.x >= bounds.x && s.z >= bounds.z && s.x + s.w <= bounds.x + bounds.w && s.z + s.d <= bounds.z + bounds.d);
    let i = spots.findIndex((s) => inBounds(s) && !taken.some((t) => overlaps(s, t)));
    if (i < 0) i = 0; // nowhere free: fall back to below (still drawn on a solid background)
    const box = spots[i]!;
    taken.push(box);
    placed.push({ id: r.id, box, leader: i >= 4 });
  }
  return placed;
}
