'use client';

/**
 * Factory life (ambient 3D). Every moving thing shows something real about the site:
 * machines and conveyors = production running; forklift and van = goods in and out; data dashes = devices talking
 * to the router, the cloud and the internet. Only mounted while Factory life is on, so with it off (or under
 * reduced motion) the scene renders on demand exactly as before.
 *
 * Performance: one instanced draw per repeated thing, matrices updated in place, all data lines in one draw.
 * A frame-rate guard switches Factory life off for the visit if the frame rate stays below 30.
 */
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import type { Company } from '@/lib/schema/company';
import type { FactoryLayout, Rect, Vec3 } from '@/lib/factory/layout';
import { networkEdges } from '@/lib/factory/network';
import { CARRIAGE_PARTS, CARTON_PARTS, FORKLIFT_PARTS, VAN_PARTS } from './models';
import { box, linkGeometry, merge, modelGeometry } from './geometry';
import { flowMaterial, tickFlow } from './flowMaterial';
import type { FactoryPalette } from './palette';

export type MachineMode = 'running' | 'erratic' | 'stopping' | 'stopped';
export type MachineView = { mode: MachineMode; speed: number };
/** How a machine should look at time t (seconds, performance clock); undefined = normal. */
export type MachineAt = (assetId: string, t: number) => MachineView | undefined;

const dummy = new THREE.Object3D();
const now = () => performance.now() / 1000;

function useDisposable<T extends { dispose(): void } | null>(value: T): T {
  useEffect(() => () => value?.dispose(), [value]);
  return value;
}

/** Keeps frames coming while mounted and watches the frame rate: `onSlow` after 5 seconds under 30 fps. */
export function LifeClock({ onSlow }: { onSlow?: () => void }) {
  const invalidate = useThree((s) => s.invalidate);
  const win = useRef({ frames: 0, time: 0, slow: 0 });
  useEffect(() => invalidate(), [invalidate]);
  useFrame((_, dt) => {
    invalidate();
    const w = win.current;
    // Ignore long gaps (tab switched, page busy loading): they aren't the scene's fault, and restart the count.
    if (dt > 0.5) {
      w.slow = 0;
      return;
    }
    w.frames++;
    w.time += dt;
    if (w.time >= 1) {
      const fps = w.frames / w.time;
      w.slow = fps < 30 ? w.slow + 1 : 0;
      w.frames = 0;
      w.time = 0;
      if (w.slow >= 5 && onSlow) {
        w.slow = 0;
        onSlow();
      }
    }
  });
  return null;
}

/** Very slowly floats its children (the cloud): a 12-second rise and fall of a few centimetres. Several Floats stay in step. */
export function Float({ active, children }: { active: boolean; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!g.current) return;
    g.current.position.y = active ? Math.sin((now() * Math.PI * 2) / 12) * 0.12 : 0;
  });
  return <group ref={g}>{children}</group>;
}

/** The moving tool head on every OT machine. Always mounted: Module A effects can make a machine erratic or stop it. */
export const Machines = memo(function Machines({
  layout,
  material,
  life,
  machineAt,
  arranged,
}: {
  layout: FactoryLayout;
  material: THREE.Material;
  life: boolean;
  machineAt?: MachineAt;
  /** Where each machine's model actually stands and its scale (first unit); the carriage rides on top of it. */
  arranged?: Map<string, { units: { x: number; z: number }[]; scale: number }>;
}) {
  const items = useMemo(() => layout.assets.filter((a) => a.category === 'OT'), [layout]);
  const geometry = useDisposable(useMemo(() => modelGeometry(CARRIAGE_PARTS), []));
  const ref = useRef<THREE.InstancedMesh>(null);
  const phase = useRef<number[]>([]);
  const invalidate = useThree((s) => s.invalidate);

  const place = (i: number, x: number, y: number) => {
    const a = items[i];
    if (!a || !ref.current) return;
    const ar = arranged?.get(a.assetId);
    const u = ar?.units[0];
    const k = ar?.scale ?? 1;
    dummy.position.set((u?.x ?? a.position[0]) + (-0.1 + x) * k, a.position[1] + y * k, u?.z ?? a.position[2]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(k);
    dummy.updateMatrix();
    dummy.scale.setScalar(1);
    ref.current.setMatrixAt(i, dummy.matrix);
  };
  useLayoutEffect(() => {
    items.forEach((_, i) => place(i, 0, 0));
    if (ref.current) {
      ref.current.instanceMatrix.needsUpdate = true;
      ref.current.computeBoundingSphere();
    }
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  useFrame((_, dtRaw) => {
    const mesh = ref.current;
    if (!mesh) return;
    const dt = Math.min(dtRaw, 0.1);
    const t = now();
    let moving = false;
    items.forEach((a, i) => {
      const v = machineAt?.(a.assetId, t);
      const mode = v?.mode ?? (life ? 'running' : 'stopped');
      const speed = v ? v.speed : life ? 1 : 0;
      if (mode === 'erratic' || (mode === 'stopping' && speed > 0) || (mode === 'running' && (life || v))) moving = true;
      const p = (phase.current[i] ?? i * 1.7) + dt * speed * (mode === 'erratic' ? 4.2 : 1.6);
      phase.current[i] = p;
      let x = Math.sin(p) * 0.42;
      let y = 0;
      if (mode === 'erratic') {
        // Jerky, irregular: two out-of-step wobbles on top of a too-fast stroke.
        x += Math.sin(t * 11.3 + i) * 0.1 + Math.sin(t * 6.1) * 0.07;
        y = Math.abs(Math.sin(t * 9.7 + i)) * 0.06;
      }
      place(i, x, y);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (moving) invalidate();
  });

  if (!items.length) return null;
  return <instancedMesh key={items.length} ref={ref} args={[geometry, material, items.length]} />;
});

/** A conveyor along the front of each production area, cartons riding it. Slows and stops with the machines. */
export const Conveyors = memo(function Conveyors({ layout, material, machineAt }: { layout: FactoryLayout; material: THREE.Material; machineAt?: MachineAt }) {
  const belts = useMemo(() => {
    return layout.zones
      .filter((z) => z.type === 'production' && z.kind === 'floor')
      .map((z) => {
        const r = z.rect;
        const pad = Math.min(1, r.w * 0.12, r.d * 0.12);
        const z0 = r.z + pad + (r.d - 2 * pad) * 0.7 + 0.15;
        const x0 = r.x + 1.2;
        const len = Math.max(2, r.w - 2.4);
        const machines = layout.assets.filter((a) => a.zoneId === z.zoneId && a.category === 'OT').map((a) => a.assetId);
        return { id: z.zoneId, x0, z: z0, len, machines, count: Math.max(2, Math.floor(len / 1.5)) };
      });
  }, [layout]);
  const frame = useDisposable(
    useMemo(() => {
      if (!belts.length) return null;
      const parts: THREE.BufferGeometry[] = [];
      for (const b of belts) {
        parts.push(box(b.len, 0.08, 0.62, b.x0 + b.len / 2, 0.72, b.z, '#2b2b2b'));
        parts.push(box(b.len, 0.12, 0.05, b.x0 + b.len / 2, 0.78, b.z - 0.33, '#4d4d4d'));
        parts.push(box(b.len, 0.12, 0.05, b.x0 + b.len / 2, 0.78, b.z + 0.33, '#4d4d4d'));
        for (let x = b.x0 + 0.2; x <= b.x0 + b.len; x += 1.6) {
          parts.push(box(0.06, 0.7, 0.06, x, 0.35, b.z - 0.26, '#4d4d4d'));
          parts.push(box(0.06, 0.7, 0.06, x, 0.35, b.z + 0.26, '#4d4d4d'));
        }
      }
      return merge(parts);
    }, [belts]),
  );
  const carton = useDisposable(useMemo(() => modelGeometry(CARTON_PARTS), []));
  const total = belts.reduce((n, b) => n + b.count, 0);
  const ref = useRef<THREE.InstancedMesh>(null);
  const offset = useRef<number[]>([]);

  useFrame((_, dtRaw) => {
    const mesh = ref.current;
    if (!mesh) return;
    const dt = Math.min(dtRaw, 0.1);
    const t = now();
    let k = 0;
    belts.forEach((b, bi) => {
      const speeds = b.machines.map((id) => machineAt?.(id, t)?.speed ?? 1);
      const speed = speeds.length ? speeds.reduce((s, v) => s + v, 0) / speeds.length : 1;
      offset.current[bi] = ((offset.current[bi] ?? 0) + dt * 0.7 * speed) % b.len;
      for (let i = 0; i < b.count; i++, k++) {
        const x = b.x0 + ((offset.current[bi]! + (i * b.len) / b.count) % b.len);
        dummy.position.set(x, 0.76, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(k, dummy.matrix);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (!frame) return null;
  return (
    <>
      <mesh geometry={frame} material={material} />
      {total > 0 && <instancedMesh key={total} ref={ref} args={[carton, material, total]} frustumCulled={false} />}
    </>
  );
});

/** Rounded-rectangle loop inside a rectangle; returns position and heading at distance s. */
function loopAt(r: Rect, s: number): { p: [number, number]; heading: number } {
  const w = r.w;
  const d = r.d;
  const per = 2 * (w + d);
  let u = ((s % per) + per) % per;
  if (u < w) return { p: [r.x + u, r.z], heading: Math.PI / 2 };
  u -= w;
  if (u < d) return { p: [r.x + w, r.z + u], heading: 0 };
  u -= d;
  if (u < w) return { p: [r.x + w - u, r.z + d], heading: -Math.PI / 2 };
  u -= w;
  return { p: [r.x, r.z + d - u], heading: Math.PI };
}

/** A forklift doing laps of each stores area. */
export const Forklifts = memo(function Forklifts({ layout, material }: { layout: FactoryLayout; material: THREE.Material }) {
  const loops = useMemo(
    () =>
      layout.zones
        .filter((z) => z.type === 'stores' && z.kind === 'floor')
        .map((z) => ({ x: z.rect.x + 1.3, z: z.rect.z + 1.9, w: Math.max(1, z.rect.w - 2.6), d: Math.max(1, z.rect.d * 0.58 - 1.9) })),
    [layout],
  );
  const geometry = useDisposable(useMemo(() => modelGeometry(FORKLIFT_PARTS), []));
  const ref = useRef<THREE.InstancedMesh>(null);
  const heading = useRef<number[]>([]);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = now();
    loops.forEach((r, i) => {
      const { p, heading: target } = loopAt(r, t * 1.3 + i * 5);
      // Ease the turn at corners instead of snapping.
      const h0 = heading.current[i] ?? target;
      let dh = target - h0;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      const h = h0 + dh * 0.12;
      heading.current[i] = h;
      dummy.position.set(p[0], 0, p[1]);
      dummy.rotation.set(0, h, 0);
      dummy.scale.setScalar(0.85);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    dummy.scale.setScalar(1);
    mesh.instanceMatrix.needsUpdate = true;
  });
  if (!loops.length) return null;
  return <instancedMesh key={loops.length} ref={ref} args={[geometry, material, loops.length]} frustumCulled={false} />;
});

/** A delivery van arrives at dispatch, waits while it's loaded, and leaves. 18-second cycle. */
export const DeliveryVan = memo(function DeliveryVan({ layout, material }: { layout: FactoryLayout; material: THREE.Material }) {
  const route = useMemo(() => {
    const stores = layout.zones.find((z) => z.type === 'stores' && z.kind === 'floor');
    if (!stores) return null;
    const b = layout.building;
    const z = stores.rect.z + stores.rect.d * 0.5;
    return { stop: b.x + b.w + 1.8, start: layout.bounds.x + layout.bounds.w + 16, z };
  }, [layout]);
  const geometry = useDisposable(useMemo(() => modelGeometry(VAN_PARTS), []));
  const mesh = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = mesh.current;
    if (!m || !route) return;
    const t = now() % 18;
    const ease = (u: number) => 1 - Math.pow(1 - u, 3);
    let x = route.start;
    if (t < 5) x = route.start + (route.stop - route.start) * ease(t / 5);
    else if (t < 10) x = route.stop;
    else if (t < 15) x = route.stop + (route.start - route.stop) * Math.pow((t - 10) / 5, 3);
    m.visible = t < 15;
    // Drives in nose first and backs out the way it came.
    m.position.set(x, 0, route.z);
    m.rotation.set(0, -Math.PI / 2, 0);
  });
  if (!route) return null;
  return <mesh ref={mesh} geometry={geometry} material={material} />;
});

/** Data moving between devices, the router, the cloud and the internet: thin dashes travelling along the network. */
export const NetworkFlow = memo(function NetworkFlow({ company, layout, palette, exclude }: { company: Company; layout: FactoryLayout; palette: FactoryPalette; exclude?: Set<string> }) {
  const edges = useMemo(() => networkEdges(company, layout).filter((e) => !(e.fromId && exclude?.has(e.fromId)) && !(e.toId && exclude?.has(e.toId))), [company, layout, exclude]);
  const geometry = useDisposable(useMemo(() => linkGeometry(edges), [edges]));
  const material = useDisposable(useMemo(() => flowMaterial(palette.link, { opacity: 0.75 }), [palette.link]));
  const ref = useRef<THREE.LineSegments>(null);
  useLayoutEffect(() => void ref.current?.computeLineDistances(), [geometry]);
  useFrame(() => {
    tickFlow(material, now() * 1.1);
  });
  return <lineSegments ref={ref} geometry={geometry} material={material} renderOrder={1} />;
});

/** Remote-support lines that appear only while a supplier's session is active (Factory life cycles through them). */
export function activeSupplier(ids: string[], t: number): string | null {
  if (!ids.length) return null;
  const slot = 9;
  const k = Math.floor(t / slot);
  const within = t - k * slot;
  return within < 5.5 ? (ids[k % ids.length] ?? null) : null;
}

export function SessionLines({ links, colour }: { links: { from: Vec3; to: Vec3 }[]; colour: string }) {
  const geometry = useDisposable(useMemo(() => linkGeometry(links), [links]));
  const material = useDisposable(useMemo(() => flowMaterial(colour, { opacity: 1, dash: 0.5, gap: 0.25 }), [colour]));
  const ref = useRef<THREE.LineSegments>(null);
  useLayoutEffect(() => void ref.current?.computeLineDistances(), [geometry]);
  useFrame(() => {
    tickFlow(material, now() * 1.6);
  });
  return <lineSegments ref={ref} geometry={geometry} material={material} renderOrder={5} />;
}
