/**
 * Geometry builders for the 3D factory. Everything static is merged so the scene needs very few draw calls:
 * one mesh per asset category (instanced), one mesh for the whole building; the cloud is in Cloud3D.tsx.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FactoryLayout, Rect, Vec3 } from '@/lib/factory/layout';
import { trayPath } from '@/lib/factory/network';
import { siteExtras } from '@/lib/factory/site';
import type { Part } from './models';
import type { Route } from '@/lib/factory/routing';
import { PALETTE, toGrey } from './palette';
import { cloudPath3d } from '@/lib/factory/cloud';

const tmpColor = new THREE.Color();

/** Machine greys per theme: dark plant on light floors (light), lighter plant on dark floors (dark). */
const MACHINE_RANGE: Record<'light' | 'dark', [number, number]> = { light: [0.1, 0.55], dark: [0.34, 0.8] };

function partGeometry(p: Part, theme: 'light' | 'dark' = 'light'): THREE.BufferGeometry {
  const g =
    p.geo === 'box'
      ? new THREE.BoxGeometry(p.args[0], p.args[1], p.args[2])
      : p.geo === 'cyl'
        ? new THREE.CylinderGeometry(p.args[0], p.args[1], p.args[2], 14)
        : new THREE.SphereGeometry(p.args[0], 16, 12);
  if (p.rotation) g.rotateX(p.rotation[0]).rotateY(p.rotation[1]).rotateZ(p.rotation[2]);
  g.translate(p.offset[0], p.offset[1], p.offset[2]);
  return withColor(g, p.keep ? p.color : toGrey(p.color, ...MACHINE_RANGE[theme]));
}

function withColor(g: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  // Same attribute set on every piece so they can be merged.
  const geo = g.index ? g.toNonIndexed() : g;
  if (geo !== g) g.dispose();
  geo.deleteAttribute('uv');
  tmpColor.set(color); // Color.set converts sRGB hex to linear already (ColorManagement on)
  const n = geo.getAttribute('position').count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colors.set([tmpColor.r, tmpColor.g, tmpColor.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export function merge(pieces: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(pieces, false) ?? new THREE.BufferGeometry();
  pieces.forEach((p) => p.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/** One geometry, with vertex colours, for a multi-part model. */
export function modelGeometry(parts: Part[], theme: 'light' | 'dark' = 'light'): THREE.BufferGeometry {
  return merge(parts.map((p) => partGeometry(p, theme)));
}

export function box(w: number, h: number, d: number, x: number, y: number, z: number, color: string): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return withColor(g, color);
}

/**
 * The whole building as one geometry: concrete slab, painted zone floors with safety-yellow boundary lines,
 * a yellow-lined main aisle along the front,
 * and cut-away walls (tall at the back and left, low at the front and right so the inside is visible).
 * Field zones get grass and a couple of cabins; cloud zones are built separately (glass).
 */
export function buildingGeometry(layout: FactoryLayout, theme: 'light' | 'dark'): THREE.BufferGeometry {
  const pieces: THREE.BufferGeometry[] = [];
  const P = PALETTE[theme];
  const b = layout.building;
  // The building's slab (the yard and grass round it come from siteGeometry)
  pieces.push(box(b.w + 1.2, 0.16, b.d + 1.2, b.x + b.w / 2, -0.08, b.z + b.d / 2, P.slab));

  for (const z of layout.zones) {
    const { x, z: zz, w, d } = z.rect;
    const cx = x + w / 2;
    const cz = zz + d / 2;
    if (z.kind === 'cloud') continue;
    if (z.kind === 'field') {
      // Customer sites: a separate little island of grass with a gravel edge (cabins, fence and sensors are instanced)
      pieces.push(box(w + 0.6, 0.14, d + 0.6, cx, -0.03, cz, P.verge));
      pieces.push(box(w, 0.16, d, cx, -0.02, cz, P.zone.field));
      continue;
    }
    pieces.push(box(w - 0.1, 0.04, d - 0.1, cx, 0.02, cz, P.zone[z.type]));
    // Painted safety-yellow boundary lines around the zone (orange is kept for warnings)
    const inset = 0.28;
    const t = 0.08;
    pieces.push(box(w - inset * 2, 0.012, t, cx, 0.046, zz + inset, P.walkway));
    pieces.push(box(w - inset * 2, 0.012, t, cx, 0.046, zz + d - inset, P.walkway));
    pieces.push(box(t, 0.012, d - inset * 2, x + inset, 0.046, cz, P.walkway));
    pieces.push(box(t, 0.012, d - inset * 2, x + w - inset, 0.046, cz, P.walkway));
    // Cut-away walls
    const tall = 2.2;
    const low = 0.35;
    const th = 0.14;
    pieces.push(box(w, tall, th, cx, tall / 2, zz, P.wall));
    pieces.push(box(th, tall, d, x, tall / 2, cz, P.wall));
    pieces.push(box(w, 0.06, th + 0.04, cx, tall + 0.03, zz, P.wallTop));
    pieces.push(box(th + 0.04, 0.06, d, x, tall + 0.03, cz, P.wallTop));
    pieces.push(box(w, low, th, cx, low / 2, zz + d, P.wall));
    pieces.push(box(th, low, d, x + w, low / 2, cz, P.wall));
  }
  // Main aisle along the front of the building (the route people walk): two yellow lines on the yard.
  const aisleZ = b.z + b.d + 0.9;
  for (const dz of [-0.45, 0.45]) pieces.push(box(b.w, 0.012, 0.08, b.x + b.w / 2, 0.006, aisleZ + dz, P.walkway));
  return merge(pieces);
}

/** Grass, verges, the yard, the road with its markings, van bays and the car park: one geometry. */
export function siteGeometry(layout: FactoryLayout, theme: 'light' | 'dark'): THREE.BufferGeometry {
  const P = PALETTE[theme];
  const s = siteExtras(layout);
  const pieces: THREE.BufferGeometry[] = [];
  const e = s.extent;
  const g = Math.max(e.w, e.d) * 3;
  const flat = (r: Rect, y: number, h: number, color: string) => box(r.w, h, r.d, r.x + r.w / 2, y - h / 2, r.z + r.d / 2, color);
  pieces.push(box(g, 0.02, g, e.x + e.w / 2, -0.2, e.z + e.d / 2, P.grass));
  // Verges either side of the road
  pieces.push(flat({ x: s.road.x - 1.2, z: s.road.z, w: s.road.w + 2.4, d: s.road.d }, -0.17, 0.02, P.verge));
  pieces.push(flat(s.road, -0.13, 0.04, P.road));
  for (let z = s.road.z + 1; z < s.road.z + s.road.d - 1; z += 3) pieces.push(box(0.12, 0.01, 1.4, s.road.x + s.road.w / 2, -0.105, z, P.roadLine));
  // Yard and car park (concrete), with bay lines
  pieces.push(flat(s.yard, -0.04, 0.12, P.yard));
  pieces.push(flat(s.carPark, -0.04, 0.12, P.yard));
  pieces.push(flat({ x: s.yard.x + s.yard.w, z: s.carPark.z + s.carPark.d / 2 - 1.5, w: s.carPark.x - (s.yard.x + s.yard.w), d: 3 }, -0.04, 0.12, P.yard));
  for (const [x1, z1, x2, z2] of s.bayLines) pieces.push(box(Math.abs(x2 - x1) || 0.08, 0.01, Math.abs(z2 - z1) || 0.08, (x1 + x2) / 2, 0.006, (z1 + z2) / 2, P.roadLine));
  for (let z = s.carPark.z; z <= s.carPark.z + s.carPark.d; z += 2.6) {
    pieces.push(box(2.4, 0.01, 0.08, s.carPark.x + 1.6, 0.006, z, P.roadLine));
    pieces.push(box(2.4, 0.01, 0.08, s.carPark.x + s.carPark.w - 1.6, 0.006, z, P.roadLine));
  }
  // Drive from the road through the gate to the yard
  pieces.push(flat({ x: s.road.x + s.road.w, z: s.gate[1] - 0.2, w: s.fenceX - (s.road.x + s.road.w) + 0.4, d: 4.2 }, -0.05, 0.1, P.yard));
  return merge(pieces);
}

/** Crisp outlines: hard edges of a geometry (soft curves skipped), for a flat, drawn look. */
export function edgesOf(geometry: THREE.BufferGeometry, angle = 28): THREE.BufferGeometry {
  return new THREE.EdgesGeometry(geometry, angle);
}

/** Outlines for every asset, person and van in one line geometry (one draw call). */
export function placedEdges(items: { geometry: THREE.BufferGeometry; position: Vec3; rotationY?: number; scale?: number }[]): THREE.BufferGeometry {
  const pieces: THREE.BufferGeometry[] = [];
  const cache = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  for (const it of items) {
    let e = cache.get(it.geometry);
    if (!e) {
      e = edgesOf(it.geometry);
      cache.set(it.geometry, e);
    }
    const c = e.clone();
    if (it.scale && it.scale !== 1) c.scale(it.scale, it.scale, it.scale);
    if (it.rotationY) c.rotateY(it.rotationY);
    c.translate(it.position[0], it.position[1], it.position[2]);
    pieces.push(c);
  }
  cache.forEach((g) => g.dispose());
  if (!pieces.length) return new THREE.BufferGeometry();
  const merged = mergeGeometries(pieces, false) ?? new THREE.BufferGeometry();
  pieces.forEach((p) => p.dispose());
  return merged;
}

/**
 * Hazard-stripe floor markings around OT machinery, as on a real shop floor: a striped square frame
 * on the floor round each OT asset. One geometry with UVs for a repeating stripe texture.
 */
export function hazardFrameGeometry(items: { position: Vec3; half?: [number, number] }[], band = 0.24): THREE.BufferGeometry | null {
  if (!items.length) return null;
  const pieces: THREE.BufferGeometry[] = [];
  for (const { position, half: h } of items) {
    const [x, y, z] = position;
    const hx = (h?.[0] ?? 1.2) + 0.45;
    const hz = (h?.[1] ?? 1.2) + 0.45;
    const strips: [number, number, number, number][] = [
      [x, z - hz, hx * 2 + band, band],
      [x, z + hz, hx * 2 + band, band],
      [x - hx, z, band, hz * 2 - band],
      [x + hx, z, band, hz * 2 - band],
    ];
    for (const [cx, cz, w, d] of strips) {
      const g = new THREE.PlaneGeometry(w, d);
      g.rotateX(-Math.PI / 2);
      // Stripe density by length: one stripe pair per 0.5 world units along the strip.
      const len = Math.max(w, d);
      const uv = g.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        if (w >= d) uv.setXY(i, u * (len / 0.5), v);
        else uv.setXY(i, v * (len / 0.5), u);
      }
      g.translate(cx, y + 0.05, cz);
      pieces.push(g);
    }
  }
  const merged = mergeGeometries(pieces, false);
  pieces.forEach((p) => p.dispose());
  return merged;
}

/** Overhead cable-tray lines (right angles, see trayPath) for many links as one line-segment geometry (one draw call). */
export function linkGeometry(links: { from: Vec3; to: Vec3; path?: Vec3[] }[], lift = 2): THREE.BufferGeometry {
  const positions: number[] = [];
  for (const { from, to, path } of links) {
    const p = path ?? trayPath(from, to, lift);
    for (let i = 0; i < p.length - 1; i++) positions.push(...p[i]!, ...p[i + 1]!);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return g;
}

/**
 * A route from lib/factory/routing.ts in 3D: floor routes are painted on the ground; links to the cloud and the
 * internet rise vertically from the router (or a field sensor), then run at height in straight lines.
 */
export function route3d(r: Route, layout: FactoryLayout, internet: Vec3): Vec3[] {
  const y = 0.075;
  const ground = r.points.map(([x, z]) => [x, y, z] as Vec3);
  const asset = (id: string) => layout.assets.find((a) => a.assetId === id);
  const rise = (from: Vec3, to: Vec3, h: number): Vec3[] => [from, [from[0], h, from[2]], [to[0], h, from[2]], [to[0], h, to[2]]];
  if (r.kind === 'internet') {
    const a = asset(r.from);
    return a ? [[a.position[0], a.position[1] + 1.9, a.position[2]], internet] : ground;
  }
  const onCloud = cloudRoute3d(r, layout);
  if (onCloud) return [...onCloud.ground, ...onCloud.face];
  if (r.kind === 'cloud' || r.kind === 'dataflow') {
    const from = asset(r.from);
    const to = r.to === 'internet' ? undefined : asset(r.to);
    if (!from) return ground;
    const start: Vec3 = [from.position[0], from.position[1] + 1.4, from.position[2]];
    if (!to) return rise(start, internet, internet[1]);
    return rise(start, to.position, to.position[1] + 0.4);
  }
  return ground;
}

/** A line to a cloud service in the scene (see cloudPath3d), or null for any other route. */
export function cloudRoute3d(r: Route, layout: FactoryLayout): { ground: Vec3[]; face: Vec3[] } | null {
  return cloudPath3d(layout, r.from, r.to);
}

const tmpM = new THREE.Matrix4();
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();

/** A square bar from a to b (for sloping runs, such as up the leaning face of the cloud). */
function bar(a: Vec3, b: Vec3, width: number): THREE.BufferGeometry {
  tmpA.set(...a);
  tmpB.set(...b);
  const g = new THREE.BoxGeometry(width, width, tmpA.distanceTo(tmpB));
  tmpM.lookAt(tmpA, tmpB, Math.abs(b[1] - a[1]) > 0.99 * tmpA.distanceTo(tmpB) ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0));
  g.applyMatrix4(tmpM);
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return withColor(g, '#ffffff');
}

/** Square bars along 3D paths (the lines on the cloud's leaning face), merged into one geometry. */
export function barGeometry(paths: Vec3[][], width: number): THREE.BufferGeometry | null {
  const pieces: THREE.BufferGeometry[] = [];
  for (const p of paths) for (let i = 0; i < p.length - 1; i++) if (Math.hypot(p[i + 1]![0] - p[i]![0], p[i + 1]![1] - p[i]![1], p[i + 1]![2] - p[i]![2]) > 1e-4) pieces.push(bar(p[i]!, p[i + 1]!, width));
  return pieces.length ? merge(pieces) : null;
}

/** Thin flat strips (or posts, for vertical runs; bars for sloping ones) along 3D paths, merged into one geometry. */
export function cableGeometry(paths: Vec3[][], width: number): THREE.BufferGeometry | null {
  const pieces: THREE.BufferGeometry[] = [];
  for (const p of paths) {
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i]!;
      const b = p[i + 1]!;
      const dx = Math.abs(b[0] - a[0]);
      const dy = Math.abs(b[1] - a[1]);
      const dz = Math.abs(b[2] - a[2]);
      if (dx + dy + dz < 1e-4) continue;
      if ([dx, dy, dz].filter((d) => d > 1e-3).length > 1) {
        pieces.push(bar(a, b, width * 0.6));
        continue;
      }
      const vertical = dy > dx && dy > dz;
      pieces.push(box(dx + width, vertical ? dy : 0.012, dz + width, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, '#ffffff'));
    }
  }
  return pieces.length ? merge(pieces) : null;
}
