'use client';

/**
 * B1: a dashed scope boundary that draws itself round the devices marked in scope (one outline on the ground,
 * one on the cloud deck), and a question-mark plate over each device marked "check / seek advice".
 */
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FactoryLayout } from '@/lib/factory/layout';
import { attachPoint } from '@/lib/factory/network';
import { useLabelsPortal } from '@/components/factory/labelsContext';

type P2 = [number, number];

/** Convex hull (monotone chain), counter-clockwise. */
export function hull(points: P2[]): P2[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: P2[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: P2[] = [];
  for (const p of [...pts].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** The boundary as a ribbon of solid dashes on the floor (1px lines are too faint), revealed dash by dash. */
function Outline({ pts, y, colour, reducedMotion }: { pts: P2[]; y: number; colour: string; reducedMotion: boolean }) {
  const geometry = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    const dash = 0.6;
    const gap = 0.35;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (let d = 0; d < len; d += dash + gap) {
        const l = Math.min(dash, len - d);
        const g = new THREE.BoxGeometry(l, 0.03, 0.16);
        g.rotateY(-ang);
        const mid = d + l / 2;
        g.translate(a[0] + Math.cos(ang) * mid, y, a[1] + Math.sin(ang) * mid);
        parts.push(g.index ? g.toNonIndexed() : g);
      }
    }
    const merged = parts.length ? mergeGeometries(parts, false) : new THREE.BufferGeometry();
    parts.forEach((g) => g.dispose());
    return merged ?? new THREE.BufferGeometry();
  }, [pts, y]);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: colour }), [colour]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  const ref = useRef<THREE.Mesh>(null);
  const born = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    born.current = performance.now() / 1000;
    invalidate();
  }, [geometry, invalidate]);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const n = geometry.getAttribute('position')?.count ?? 0;
    const k = reducedMotion ? 1 : Math.min(1, (performance.now() / 1000 - born.current) / 0.9);
    // 36 vertices per dash (non-indexed box).
    m.geometry.setDrawRange(0, Math.floor((n / 36) * k) * 36);
    if (k < 1) invalidate();
  });
  return <mesh ref={ref} geometry={geometry} material={material} renderOrder={6} />;
}

export default function ScopeBoundary({ layout, inScope, advice, colour, reducedMotion }: { layout: FactoryLayout; inScope: string[]; advice: string[]; colour: string; reducedMotion: boolean }) {
  const portal = useLabelsPortal();
  const outlines = useMemo(() => {
    const groups = new Map<number, P2[]>();
    for (const a of layout.assets) {
      if (!inScope.includes(a.assetId)) continue;
      const y = a.position[1];
      const r = 1.6;
      const l = groups.get(y) ?? [];
      l.push([a.position[0] - r, a.position[2] - r], [a.position[0] + r, a.position[2] - r], [a.position[0] + r, a.position[2] + r], [a.position[0] - r, a.position[2] + r]);
      groups.set(y, l);
    }
    return [...groups].map(([y, pts]) => ({ y, pts: hull(pts) }));
  }, [layout, inScope]);
  return (
    <group>
      {outlines.map((o) => (
        <Outline key={`${o.y}:${o.pts.map((p) => p.join(',')).join(';')}`} pts={o.pts} y={o.y + 0.14} colour={colour} reducedMotion={reducedMotion} />
      ))}
      {layout.assets
        .filter((a) => advice.includes(a.assetId))
        .map((a) => {
          const p = attachPoint(a);
          return (
            <Html key={a.assetId} portal={portal} center position={[p[0], p[1] + 0.9, p[2]]} style={{ pointerEvents: 'none' }} zIndexRange={[30, 20]}>
              <span className="badge fx-pop whitespace-nowrap border-fg bg-surface text-fg">
                <span aria-hidden="true" className="font-bold">
                  ?
                </span>
                Check
              </span>
            </Html>
          );
        })}
    </group>
  );
}
