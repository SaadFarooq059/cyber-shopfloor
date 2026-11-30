/**
 * Framing the camera so a set of 3D points (the site's ground corners and the floating cloud) all fit on screen,
 * for any screen shape. Pure: the 3D view uses it for "Show whole site", and a unit test checks every point lands
 * inside the view.
 */
import type { Vec3 } from './layout';

/** The default viewing direction (from the target towards the camera): from the front, a little to the right, high. */
export const VIEW_DIR: Vec3 = [0.12, 0.72, 0.66];

const norm = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export type Fit = { target: Vec3; position: Vec3; distance: number };

/** Screen position (-1…1 on each axis at the edge of the view) of a point for a camera fit. */
export function project(p: Vec3, fit: Fit, vfov: number, aspect: number): [number, number] {
  const d = norm([fit.position[0] - fit.target[0], fit.position[1] - fit.target[1], fit.position[2] - fit.target[2]]);
  const f: Vec3 = [-d[0], -d[1], -d[2]];
  const r = norm(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  const v: Vec3 = [p[0] - fit.position[0], p[1] - fit.position[1], p[2] - fit.position[2]];
  const depth = dot(v, f);
  const tv = Math.tan(vfov / 2);
  return [dot(v, r) / (depth * tv * aspect), dot(v, u) / (depth * tv)];
}

/**
 * The closest camera (looking along `dir`, target on the ground) that keeps every point inside the view, with the
 * points centred on screen. `margin` > 1 leaves room round the edges.
 */
export function fitPoints(points: Vec3[], vfov: number, aspect: number, margin = 1, dir: Vec3 = VIEW_DIR): Fit {
  const d = norm(dir);
  const f: Vec3 = [-d[0], -d[1], -d[2]];
  const r = norm(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  const tv = Math.tan(vfov / 2);
  const th = tv * aspect;
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[2]);
  let target: Vec3 = [(Math.min(...xs) + Math.max(...xs)) / 2, 0, (Math.min(...zs) + Math.max(...zs)) / 2];
  const distanceFor = (t: Vec3) =>
    Math.max(
      0.1,
      ...points.map((p) => {
        const v: Vec3 = [p[0] - t[0], p[1] - t[1], p[2] - t[2]];
        return Math.max(Math.abs(dot(v, r)) / th, Math.abs(dot(v, u)) / tv) + dot(v, d);
      }),
    );
  // Ground directions that move the picture sideways (r) and up and down the screen (u, flattened).
  const gu = norm([u[0], 0, u[2]]);
  const guScreen = dot(gu, u);
  for (let i = 0; i < 6; i++) {
    const dist = distanceFor(target);
    const fit: Fit = { target, position: [target[0] + d[0] * dist, target[1] + d[1] * dist, target[2] + d[2] * dist], distance: dist };
    const scr = points.map((p) => project(p, fit, vfov, aspect));
    const midX = (Math.min(...scr.map((s) => s[0])) + Math.max(...scr.map((s) => s[0]))) / 2;
    const midY = (Math.min(...scr.map((s) => s[1])) + Math.max(...scr.map((s) => s[1]))) / 2;
    if (Math.abs(midX) < 1e-3 && Math.abs(midY) < 1e-3) break;
    const sx = midX * th * dist * 0.9;
    const sy = (midY * tv * dist * 0.9) / (guScreen || 1);
    target = [target[0] + r[0] * sx + gu[0] * sy, 0, target[2] + r[2] * sx + gu[2] * sy];
  }
  const distance = distanceFor(target) * margin;
  return { target, position: [target[0] + d[0] * distance, target[1] + d[1] * distance, target[2] + d[2] * distance], distance };
}
