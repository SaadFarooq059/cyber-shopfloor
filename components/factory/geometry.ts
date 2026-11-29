/**
 * Geometry builders for the 3D factory. Everything static is merged so the scene needs very few draw calls:
 * one mesh per asset category (instanced), one mesh for the whole building, one for the glass cloud deck.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FactoryLayout, Vec3 } from '@/lib/factory/layout';
import type { Part } from './models';
import { PALETTE, toGrey } from './palette';

const tmpColor = new THREE.Color();

function partGeometry(p: Part): THREE.BufferGeometry {
  const g =
    p.geo === 'box'
      ? new THREE.BoxGeometry(p.args[0], p.args[1], p.args[2])
      : p.geo === 'cyl'
        ? new THREE.CylinderGeometry(p.args[0], p.args[1], p.args[2], 14)
        : new THREE.SphereGeometry(p.args[0], 16, 12);
  if (p.rotation) g.rotateX(p.rotation[0]).rotateY(p.rotation[1]).rotateZ(p.rotation[2]);
  g.translate(p.offset[0], p.offset[1], p.offset[2]);
  return withColor(g, p.keep ? p.color : toGrey(p.color));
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
export function modelGeometry(parts: Part[]): THREE.BufferGeometry {
  return merge(parts.map(partGeometry));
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
  // Ground under the whole site
  const gb = layout.bounds;
  const g = Math.max(gb.w, gb.d) * 2.6;
  pieces.push(box(g, 0.02, g, gb.x + gb.w / 2, -0.18, gb.z + gb.d / 2, P.ground));
  pieces.push(box(b.w + 1.2, 0.16, b.d + 1.2, b.x + b.w / 2, -0.08, b.z + b.d / 2, P.slab));

  for (const z of layout.zones) {
    const { x, z: zz, w, d } = z.rect;
    const cx = x + w / 2;
    const cz = zz + d / 2;
    if (z.kind === 'cloud') continue;
    if (z.kind === 'field') {
      pieces.push(box(w, 0.1, d, cx, -0.05, cz, P.zone.field));
      // Portable cabins on the customer site, purely scenic
      pieces.push(box(2.4, 1.1, 1.2, x + w * 0.62, 0.55, zz + d * 0.5, P.wall));
      pieces.push(box(2.4, 1.1, 1.2, x + w * 0.82, 0.55, zz + d * 0.5, P.wall));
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
  // Main aisle along the front of the building (the route people walk): two yellow lines on the slab.
  const aisleZ = b.z + b.d + 0.9;
  pieces.push(box(b.w + 1.2, 0.16, 1.4, b.x + b.w / 2, -0.08, b.z + b.d + 0.6 + 0.7, P.slab));
  for (const dz of [-0.45, 0.45]) pieces.push(box(b.w, 0.012, 0.08, b.x + b.w / 2, 0.006, aisleZ + dz, P.walkway));
  return merge(pieces);
}

/** Crisp outlines: hard edges of a geometry (soft curves skipped), for a flat, drawn look. */
export function edgesOf(geometry: THREE.BufferGeometry, angle = 28): THREE.BufferGeometry {
  return new THREE.EdgesGeometry(geometry, angle);
}

/** Outlines for every asset, person and van in one line geometry (one draw call). */
export function placedEdges(items: { geometry: THREE.BufferGeometry; position: Vec3; rotationY?: number }[]): THREE.BufferGeometry {
  const pieces: THREE.BufferGeometry[] = [];
  const cache = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  for (const it of items) {
    let e = cache.get(it.geometry);
    if (!e) {
      e = edgesOf(it.geometry);
      cache.set(it.geometry, e);
    }
    const c = e.clone();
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
export function hazardFrameGeometry(positions: Vec3[], half = 1.45, band = 0.24): THREE.BufferGeometry | null {
  if (!positions.length) return null;
  const pieces: THREE.BufferGeometry[] = [];
  for (const [x, y, z] of positions) {
    const strips: [number, number, number, number][] = [
      [x, z - half, half * 2 + band, band],
      [x, z + half, half * 2 + band, band],
      [x - half, z, band, half * 2 - band],
      [x + half, z, band, half * 2 - band],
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

/** Glass decks for cloud zones, plus the thin posts that show they float above the site. */
export function cloudDeckGeometry(layout: FactoryLayout, theme: 'light' | 'dark' = 'light'): THREE.BufferGeometry | null {
  const pieces: THREE.BufferGeometry[] = [];
  for (const z of layout.zones) {
    if (z.kind !== 'cloud') continue;
    const { x, z: zz, w, d } = z.rect;
    pieces.push(box(w, 0.18, d, x + w / 2, z.elevation - 0.09, zz + d / 2, PALETTE[theme].cloudDeck));
  }
  return pieces.length ? merge(pieces) : null;
}

export function cloudPostsGeometry(layout: FactoryLayout): THREE.BufferGeometry | null {
  const pieces: THREE.BufferGeometry[] = [];
  for (const z of layout.zones) {
    if (z.kind !== 'cloud') continue;
    const { x, z: zz, w, d } = z.rect;
    for (const [px, pz] of [
      [x + 0.4, zz + 0.4],
      [x + w - 0.4, zz + 0.4],
      [x + 0.4, zz + d - 0.4],
      [x + w - 0.4, zz + d - 0.4],
    ] as const) {
      const g = new THREE.CylinderGeometry(0.05, 0.05, z.elevation, 8);
      g.translate(px, z.elevation / 2, pz);
      pieces.push(withColor(g, '#8d9196'));
    }
  }
  return pieces.length ? merge(pieces) : null;
}

/** Arched supplier access lines as one line-segment geometry (one draw call for all of them). */
export function linkGeometry(links: { from: Vec3; to: Vec3 }[]): THREE.BufferGeometry {
  const positions: number[] = [];
  for (const { from, to } of links) {
    const mid = new THREE.Vector3((from[0] + to[0]) / 2, Math.max(from[1], to[1]) + 2, (from[2] + to[2]) / 2);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...from), mid, new THREE.Vector3(...to));
    const p = curve.getPoints(24);
    for (let i = 0; i < p.length - 1; i++) positions.push(p[i]!.x, p[i]!.y, p[i]!.z, p[i + 1]!.x, p[i + 1]!.y, p[i + 1]!.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return g;
}
