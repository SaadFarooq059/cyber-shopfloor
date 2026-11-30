'use client';

/**
 * The 3D factory (SPEC §16). Loaded with next/dynamic + ssr:false from FactoryView, so three.js never runs
 * during the static build and only loads on /company.
 *
 * Look: the safety-signage palette (components/factory/palette.ts). Flat shading, crisp outlines, no soft shadows.
 * Areas carry black-and-yellow floor signage plates and yellow boundary lines; OT machinery has hazard-stripe
 * floor markings; status rings use the status colours only.
 *
 * Performance: render on demand, DPR capped at 1.5 (1 when adaptive quality drops), merged static geometry,
 * one instanced draw per asset category, all outlines in two line draws, invisible-material hit boxes
 * (no draw cost), everything disposed on unmount.
 */
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { CameraControls, Html, PerformanceMonitor } from '@react-three/drei';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { Company } from '@/lib/schema/company';
import type { AssetStatus } from '@/lib/engine/progress';
import type { FactoryLayout, Rect, Vec3 } from '@/lib/factory/layout';
import { ASSET_CATEGORIES } from '@/lib/schema/keys';
import type { AssetCategory } from '@/lib/schema/common';
import { ASSET_MODELS, PERSON_REST, PERSON_TORSO, VAN_PARTS } from './models';
import { buildingGeometry, cableGeometry, cloudDeckGeometry, cloudPostsGeometry, edgesOf, hazardFrameGeometry, modelGeometry, placedEdges, route3d } from './geometry';
import { computeRoutes, type Route, type RoutingResult } from '@/lib/factory/routing';
import { ALL_SITE_LAYERS, connectionVisibility, type Layers } from '@/lib/factory/layers';
import { SCOPE_TEXT, type AssetOverlay } from '@/lib/factory/overlays';
import { PALETTE, ROLE_GREYS, STATE_COLOURS, STATE_MARK, type FactoryPalette } from './palette';
import type { Selection } from './types';
import { suspendLife, useMotionSettings } from '@/lib/client/motion';
import { internetPoint } from '@/lib/factory/network';
import { LabelsContext } from './labelsContext';
import { Conveyors, DeliveryVan, Float, Forklifts, LifeClock, Machines, NetworkFlow, SessionLines, activeSupplier, type MachineAt } from './life';
import { LabelDeclutter } from './LabelDeclutter';

export type Factory3DProps = {
  company: Company;
  layout: FactoryLayout;
  statuses: Map<string, AssetStatus>;
  selection: Selection | null;
  onSelect: (s: Selection | null) => void;
  /** Zone the camera should frame; null = whole site. */
  focusZoneId: string | null;
  /** Changes whenever the camera should re-frame even if the zone is the same. */
  cameraToken: number;
  reducedMotion: boolean;
  theme: 'light' | 'dark';
  /** Assets to mark with an ink bracket and a label, e.g. the devices an assessor sampled (Module C). */
  highlight?: Map<string, string>;
  /** Asset the assessor figure stands at (Module C). Undefined = no assessor. Null = at the site entrance. */
  assessorAt?: string | null;
  /** False for a still hero picture: no camera controls and no pointer input. */
  interactive?: boolean;
  /** Fly the camera in over the site on first load (once per visit; skippable with any key or click). */
  intro?: boolean;
  /** Factory life for this view; false switches it off here whatever the setting. */
  life?: boolean;
  /** Circle the camera when idle, whatever the setting (e.g. the facilitator's waiting screen). */
  autoTour?: boolean;
  /** Module A effects: how each machine should look at a given time. */
  machineAt?: MachineAt;
  /** Assets cut off from the network (Module A "isolate"): no data flows to or from them. */
  isolated?: Set<string>;
  /** Extra scene content (effects layers), rendered inside the canvas. */
  children?: React.ReactNode;
  /** Area the camera should frame instead of the zone/site (e.g. where an effect is happening). */
  focusBox?: (Rect & { y: number }) | null;
  /** Map layers (the factory page). Without them, a scene shows the site and its suppliers as before. */
  layers?: Layers;
  /** Cable routes, if the page has already worked them out (shared with the 2D plan). */
  routing?: RoutingResult;
  /** Module layer details per device (scope, open findings, CE+ sample). */
  overlays?: Map<string, AssetOverlay>;
};

type Quality = 'high' | 'low';
type LabelsRef = React.RefObject<HTMLDivElement | null>;

function subscribeVisibility(cb: () => void) {
  document.addEventListener('visibilitychange', cb);
  return () => document.removeEventListener('visibilitychange', cb);
}
/** False while the tab is hidden: Factory life pauses. */
function usePageVisible(): boolean {
  return useSyncExternalStore(subscribeVisibility, () => document.visibilityState !== 'hidden', () => true);
}

const INTRO_KEY = 'css-intro-seen';
function introSeen(): boolean {
  try {
    return sessionStorage.getItem(INTRO_KEY) === '1';
  } catch {
    return false;
  }
}
function markIntroSeen() {
  try {
    sessionStorage.setItem(INTRO_KEY, '1');
  } catch {
    /* storage unavailable: the fly-in may play again next time */
  }
}

export default function Factory3D(props: Factory3DProps) {
  const [quality, setQuality] = useState<Quality>('high');
  const bg = PALETTE[props.theme].bg;
  const { settings, suspended } = useMotionSettings();
  const visible = usePageVisible();
  const lifeOn = props.life !== false && settings.life && !suspended && !props.reducedMotion && visible;
  const tourOn = (props.autoTour ?? settings.tour) && !props.reducedMotion && visible;
  const [introPlaying, setIntroPlaying] = useState(false);
  // Labels render into this overlay we own, rather than R3F's wrapper element: avoids a DOM removal conflict on unmount.
  const labels = useRef<HTMLDivElement>(null);
  return (
    <div className={`relative h-full w-full ${props.interactive === false ? 'pointer-events-none' : ''}`} data-quality={quality} data-life={lifeOn ? '1' : '0'}>
      <Canvas
        // Antialiasing is fixed when the WebGL context is created, so the low-quality step recreates the canvas.
        key={quality}
        dpr={quality === 'high' ? [1, 1.5] : 1}
        frameloop="demand"
        shadows={false}
        camera={{ position: [0, 32, 36], fov: 45, near: 0.5, far: 400 }}
        gl={{ antialias: quality === 'high', powerPreference: 'high-performance' }}
        onPointerMissed={() => props.onSelect(null)}
        aria-hidden="true"
      >
        <color attach="background" args={[bg]} />
        {/* Adaptive quality only while frames run continuously (Factory life): with render-on-demand the frame
            timing is irregular by design, and a false "decline" would recreate the canvas mid-effect. */}
        {quality === 'high' && lifeOn && <PerformanceMonitor onDecline={() => setQuality('low')} flipflops={2} onFallback={() => setQuality('low')} />}
        <Scene {...props} labels={labels} quality={quality} lifeOn={lifeOn} tourOn={tourOn} onIntro={setIntroPlaying} />
      </Canvas>
      <div ref={labels} className="pointer-events-none absolute inset-0 overflow-hidden" />
      {introPlaying && (
        <p className="mono pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap border border-border-strong bg-surface px-2 py-0.5 text-xs uppercase" aria-hidden="true">
          Flying in · press any key or click to skip
        </p>
      )}
    </div>
  );
}

/** Disposes a three.js resource created outside JSX when it is replaced or the scene unmounts. */
function useDisposable<T extends { dispose(): void } | null>(value: T): T {
  useEffect(() => () => value?.dispose(), [value]);
  return value;
}

function Scene({
  company,
  layout,
  statuses,
  selection,
  onSelect,
  focusZoneId,
  cameraToken,
  reducedMotion,
  theme,
  labels,
  quality,
  highlight,
  assessorAt,
  interactive = true,
  intro = false,
  machineAt,
  isolated,
  children,
  focusBox,
  lifeOn,
  tourOn,
  onIntro,
  layers,
  routing,
  overlays,
}: Factory3DProps & { labels: LabelsRef; quality: Quality; lifeOn: boolean; tourOn: boolean; onIntro: (playing: boolean) => void }) {
  const P = PALETTE[theme];
  const L = layers ?? ALL_SITE_LAYERS;
  const legacy = !layers;
  const routes = useMemo(() => (routing ?? computeRoutes(company, layout)).routes, [routing, company, layout]);
  const internet = useMemo(() => internetPoint(layout, company), [layout, company]);
  const [session, setSession] = useState<string | null>(null);
  const controls = useRef<CameraControls>(null);
  const viewport = useThree((st) => st.size);
  const invalidate = useThree((st) => st.invalidate);
  const [hover, setHover] = useState<string | null>(null);
  const firstFrame = useRef(true);
  const introState = useRef<'pending' | 'playing' | 'done'>(intro && !reducedMotion && !introSeen() ? 'pending' : 'done');

  // Camera: frame the focused zone, or the whole site, for any screen shape.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const zone = focusBox ? undefined : layout.zones.find((z) => z.zoneId === focusZoneId);
    const b = layout.bounds;
    const r: Rect = focusBox ?? (zone ? zone.rect : { x: b.x - 5, z: b.z, w: b.w + 5, d: b.d });
    const y = focusBox ? focusBox.y : zone ? zone.elevation : 0;
    const cx = r.x + r.w / 2;
    const cz = r.z + r.d / 2;
    const vfov = (45 * Math.PI) / 180;
    const aspect = Math.max(0.3, viewport.width / Math.max(1, viewport.height));
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const fit = Math.max(r.w / 2 / Math.tan(hfov / 2), (r.d * 0.8) / 2 / Math.tan(vfov / 2));
    const dist = fit * (zone || focusBox ? 1.3 : interactive ? 1.2 : 0.92) + 3;
    const final = [cx + dist * 0.12, y + dist * 0.72, cz + dist * 0.66, cx, y, cz] as const;
    if (introState.current === 'pending' && !zone && !focusBox) {
      // First load: start high and wide, turned away, then glide down to the overview.
      introState.current = 'playing';
      markIntroSeen();
      void c.setLookAt(cx - dist * 1.1, y + dist * 1.5, cz + dist * 1.4, cx, y, cz, false);
      c.smoothTime = 1.1;
      onIntro(true);
      const end = () => {
        if (introState.current !== 'playing') return;
        introState.current = 'done';
        c.smoothTime = reducedMotion ? 0 : 0.45;
        onIntro(false);
        window.removeEventListener('keydown', skip);
        window.removeEventListener('pointerdown', skip);
        window.removeEventListener('wheel', skip);
      };
      const skip = () => {
        if (introState.current !== 'playing') return;
        void c.setLookAt(...final, false);
        end();
      };
      window.addEventListener('keydown', skip);
      window.addEventListener('pointerdown', skip);
      window.addEventListener('wheel', skip, { passive: true });
      requestAnimationFrame(() => void c.setLookAt(...final, true).then(end));
      firstFrame.current = false;
      return;
    }
    if (introState.current === 'playing') {
      introState.current = 'done';
      c.smoothTime = reducedMotion ? 0 : 0.45;
      onIntro(false);
    }
    void c.setLookAt(...final, !reducedMotion && !firstFrame.current);
    firstFrame.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusZoneId, cameraToken, layout, reducedMotion, viewport.width, viewport.height, interactive, focusBox?.x, focusBox?.z, focusBox?.w, focusBox?.d, focusBox?.y]);

  const assetsById = useMemo(() => new Map(company.assets.map((a) => [a.id, a])), [company]);
  // Narrow canvases (phones): compact shape-coded state markers; full text on hover/selection and in the list.
  const compact = viewport.width < 700;
  const selectedAsset = selection?.kind === 'asset' ? selection.id : null;
  const selectedSupplier = selection?.kind === 'supplier' ? selection.id : null;
  const activeZoneId = selection?.kind === 'zone' ? selection.id : selection?.kind === 'asset' ? assetsById.get(selection.id)?.zoneId : null;
  const activeZone = layout.zones.find((z) => z.zoneId === activeZoneId);
  const hoverZone = hover?.startsWith('zone:') ? layout.zones.find((z) => `zone:${z.zoneId}` === hover) : undefined;

  const pick = (s: Selection) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(s);
  };
  const hoverOn = (id: string) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHover(id);
    document.body.style.cursor = 'pointer';
  };
  const hoverOff = () => {
    setHover(null);
    document.body.style.cursor = '';
  };
  useEffect(() => () => void (document.body.style.cursor = ''), []);
  // Hover and selection change what's drawn: ask for a frame (render on demand).
  useEffect(() => invalidate(), [hover, selection, statuses, theme, quality, invalidate]);

  // Shared materials
  const vertexMat = useDisposable(useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), []));
  const glassMat = useDisposable(useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55, flatShading: true }), []));
  const edgeMat = useDisposable(useMemo(() => new THREE.LineBasicMaterial({ color: P.edge }), [P.edge]));
  const hitMat = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ visible: false }), []));

  // Static geometry
  // Ground is merged into the building geometry (same material, one draw).
  const building = useDisposable(useMemo(() => buildingGeometry(layout, theme), [layout, theme]));
  const buildingEdges = useDisposable(useMemo(() => edgesOf(building), [building]));
  const hazard = useDisposable(useMemo(() => hazardFrameGeometry(layout.assets.filter((a) => a.category === 'OT').map((a) => a.position)), [layout]));
  const deck = useDisposable(useMemo(() => cloudDeckGeometry(layout, theme), [layout, theme]));
  const posts = useDisposable(useMemo(() => cloudPostsGeometry(layout), [layout]));

  return (
    <>
      <CameraControls ref={controls} enabled={interactive} minDistance={4} maxDistance={120} maxPolarAngle={Math.PI / 2.2} smoothTime={reducedMotion ? 0 : 0.45} />

      {/* Flat, even light: neutral ambient plus one key light so faces read as flat planes */}
      <ambientLight intensity={theme === 'dark' ? 1.5 : 1.35} />
      <directionalLight position={[14, 30, 20]} intensity={theme === 'dark' ? 1.25 : 0.95} />

      {/* Building: one merged mesh, plus its outlines */}
      <mesh geometry={building} material={vertexMat} />
      <lineSegments geometry={buildingEdges} material={edgeMat} />
      {hazard && <HazardMarkings geometry={hazard} colours={P.hazard} />}
      {L.areas && <FloorSigns layout={layout} palette={P} />}
      {/* The cloud zone floats gently while Factory life is on */}
      <Float active={lifeOn}>
        {deck && <mesh geometry={deck} material={glassMat} renderOrder={2} />}
        {posts && <mesh geometry={posts} material={vertexMat} />}
        <CategoryInstances category="Cloud" layout={layout} material={vertexMat} />
        <Outlines layout={layout} material={edgeMat} cloud />
      </Float>

      {/* Factory life: production, goods in and out, and data moving round the network */}
      <Machines layout={layout} material={vertexMat} life={lifeOn} machineAt={machineAt} />
      {lifeOn && (
        <>
          <LifeClock onSlow={suspendLife} />
          <Conveyors layout={layout} material={vertexMat} machineAt={machineAt} />
          <Forklifts layout={layout} material={vertexMat} />
          <DeliveryVan layout={layout} material={vertexMat} />
        </>
      )}
      {/* Data flows: dashes along the network (moving while Factory life is on) */}
      {(legacy ? lifeOn : L.dataflows) && <NetworkFlow company={company} layout={layout} palette={P} exclude={isolated} />}
      {((legacy && lifeOn) || L.network || L.dataflows) && (
        <Html portal={labels as React.RefObject<HTMLElement>} position={internet} center style={{ pointerEvents: 'none' }} zIndexRange={[5, 0]}>
          <span data-label="internet" data-priority="1" className="mono whitespace-nowrap border border-border-strong bg-surface px-1.5 text-[11px] uppercase text-fg">
            Internet
          </span>
        </Html>
      )}
      <AutoTour controls={controls} enabled={tourOn} />
      <LabelDeclutter labels={labels} />
      <LabelsContext.Provider value={labels as React.RefObject<HTMLElement | null>}>{children}</LabelsContext.Provider>

      {/* Zone highlight (hover/selection) and hit areas */}
      {[activeZone, hoverZone !== activeZone ? hoverZone : undefined].map((z, i) =>
        z ? (
          <mesh key={i} position={[z.rect.x + z.rect.w / 2, z.elevation + 0.06, z.rect.z + z.rect.d / 2]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
            <planeGeometry args={[z.rect.w - 0.2, z.rect.d - 0.2]} />
            <meshBasicMaterial color={P.select} transparent opacity={i === 0 ? 0.12 : 0.06} depthWrite={false} />
          </mesh>
        ) : null,
      )}
      {layout.zones.map((z) => (
        <mesh
          key={z.zoneId}
          position={[z.rect.x + z.rect.w / 2, z.elevation, z.rect.z + z.rect.d / 2]}
          material={hitMat}
          onClick={pick({ kind: 'zone', id: z.zoneId })}
          onPointerOver={hoverOn(`zone:${z.zoneId}`)}
          onPointerOut={hoverOff}
        >
          <boxGeometry args={[z.rect.w, 0.2, z.rect.d]} />
        </mesh>
      ))}

      {/* Assets: one instanced draw per category */}
      {L.devices &&
        ASSET_CATEGORIES.filter((cat) => cat !== 'Cloud').map((cat) => <CategoryInstances key={cat} category={cat} layout={layout} material={vertexMat} />)}
      {L.devices && <StatusRings layout={layout} statuses={statuses} />}
      {L.devices && <Outlines layout={layout} material={edgeMat} />}
      <CableRoutes
        routes={routes}
        layout={layout}
        internet={internet}
        company={company}
        layers={L}
        selection={selection}
        session={session}
        colour={P.cable}
        hiColour={P.select}
      />
      {highlight && <Brackets layout={layout} ids={highlight} colour={P.select} />}
      {assessorAt !== undefined && <Assessor layout={layout} at={assessorAt} reducedMotion={reducedMotion} labels={labels} />}

      {/* Asset hit boxes, hover/selection rings and labels */}
      {layout.assets.map((a) => {
        const status = statuses.get(a.assetId);
        const selected = a.assetId === selectedAsset;
        const hovered = hover === a.assetId;
        const linked = selectedSupplier ? company.suppliers.find((s) => s.id === selectedSupplier)?.assetIds.includes(a.assetId) : false;
        const showName = selected || hovered || linked;
        const ov = overlays?.get(a.assetId);
        const chips = [
          L.scope && ov?.scope ? `${SCOPE_TEXT[ov.scope].mark} ${SCOPE_TEXT[ov.scope].text}` : null,
          L.findings && ov && ov.openFindings.length ? `◆ ${ov.openFindings.length} open finding${ov.openFindings.length === 1 ? '' : 's'}` : null,
          L.sample && ov && ov.sampled ? `◎ Sampled${ov.sampled > 1 ? ` ×${ov.sampled}` : ''}` : null,
        ].filter((c): c is string => !!c);
        if (!L.devices && !selected) return null;
        return (
          <group key={a.assetId} position={a.position}>
            <mesh position={[0, 0.9, 0]} material={hitMat} onClick={pick({ kind: 'asset', id: a.assetId })} onPointerOver={hoverOn(a.assetId)} onPointerOut={hoverOff}>
              <boxGeometry args={[1.9, 1.9, 1.5]} />
            </mesh>
            {(selected || hovered) && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]} renderOrder={4}>
                <ringGeometry args={[1.32, selected ? 1.5 : 1.42, 48]} />
                <meshBasicMaterial color={P.select} transparent opacity={selected ? 1 : 0.6} depthWrite={false} />
              </mesh>
            )}
            {(status || showName || highlight?.has(a.assetId) || chips.length > 0) && (
              <Html portal={labels as React.RefObject<HTMLElement>} position={[0, 2.35, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[20, 10]}>
                <div className="flex flex-col items-center gap-0.5" data-label={`asset:${a.assetId}`} data-priority={showName ? 4 : status?.state === 'compromised' ? 3 : 2}>
                  {showName && <span className="whitespace-nowrap border border-fg bg-surface px-1.5 text-xs font-semibold text-fg">{assetsById.get(a.assetId)?.name}</span>}
                  {status && compact && !showName && <StateMark state={status.state} />}
                  {status && (!compact || showName) && (
                    <span className={`badge ${BADGE[status.state]}`}>
                      <span aria-hidden="true">{STATE_MARK[status.state]}</span>
                      {status.label}
                    </span>
                  )}
                  {!status && highlight?.get(a.assetId) && (!compact || showName) && <span className="badge border-fg bg-surface text-fg">{highlight.get(a.assetId)}</span>}
                  {(!compact || showName) && chips.map((c) => <span key={c} className="badge border-fg bg-surface text-fg">{c}</span>)}
                </div>
              </Html>
            )}
          </group>
        );
      })}

      {/* People */}
      {L.people && <People company={company} layout={layout} material={vertexMat} walking={lifeOn} />}
      {L.people && layout.people.map((p) => {
        const sel = selection?.kind === 'person' && selection.id === p.personId;
        const show = sel || hover === `person:${p.personId}`;
        return (
          <group key={p.personId} position={p.position}>
            <mesh position={[0, 0.7, 0]} material={hitMat} onClick={pick({ kind: 'person', id: p.personId })} onPointerOver={hoverOn(`person:${p.personId}`)} onPointerOut={hoverOff}>
              <cylinderGeometry args={[0.4, 0.4, 1.5, 8]} />
            </mesh>
            {sel && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]}>
                <ringGeometry args={[0.38, 0.52, 32]} />
                <meshBasicMaterial color={P.select} />
              </mesh>
            )}
            {show && (
              <Html portal={labels as React.RefObject<HTMLElement>} position={[0, 1.75, 0]} center style={{ pointerEvents: 'none' }}>
                <span data-label={`person:${p.personId}`} data-priority="5" className="whitespace-nowrap border border-fg bg-surface px-1.5 text-xs font-semibold text-fg">{company.people.find((x) => x.id === p.personId)?.name}</span>
              </Html>
            )}
          </group>
        );
      })}

      {/* Suppliers: vans at the site edge, with access lines */}
      {(L.suppliers || selectedSupplier) && <Vans layout={layout} material={vertexMat} />}
      <RemoteSessions company={company} layout={layout} hiColour={P.select} life={lifeOn && (legacy || L.suppliers)} onActive={setSession} />
      {layout.suppliers.map((s) => {
        const supplier = company.suppliers.find((x) => x.id === s.supplierId);
        const sel = s.supplierId === selectedSupplier;
        if (!L.suppliers && !sel) return null;
        const live = session === s.supplierId;
        return (
          <group key={s.supplierId}>
            <mesh position={[s.position[0], 0.8, s.position[2]]} material={hitMat} onClick={pick({ kind: 'supplier', id: s.supplierId })} onPointerOver={hoverOn(`sup:${s.supplierId}`)} onPointerOut={hoverOff}>
              <boxGeometry args={[1.4, 1.7, 2.8]} />
            </mesh>
            {(interactive || live) && (!compact || sel || live || hover === `sup:${s.supplierId}`) && (
            <Html portal={labels as React.RefObject<HTMLElement>} position={[s.position[0], 2.1, s.position[2]]} center style={{ pointerEvents: 'none' }} zIndexRange={[10, 0]}>
              {/* A live remote session is shown as part of the supplier's own label, never as a separate tag on top of it. */}
              <span data-label={`supplier:${s.supplierId}`} data-priority={sel || live ? 4 : 1} className="flex flex-col items-stretch">
                <span
                  className={`mono whitespace-nowrap border px-1.5 text-[11px] uppercase ${
                    sel || hover === `sup:${s.supplierId}` ? 'border-primary-border bg-primary text-primary-fg' : 'border-border-strong bg-surface text-fg'
                  }`}
                >
                  {supplier?.name.replace(/\s*\(fictional\)$/i, '')}
                </span>
                {live && <span className="mono whitespace-nowrap border border-t-0 border-fg bg-fg px-1.5 text-[11px] uppercase text-bg">Remote session active</span>}
              </span>
            </Html>
            )}
          </group>
        );
      })}
    </>
  );
}

const dummy = new THREE.Object3D();

/** All assets of one category as a single InstancedMesh (one draw call). */
const CategoryInstances = memo(function CategoryInstances({ category, layout, material }: { category: AssetCategory; layout: FactoryLayout; material: THREE.Material }) {
  const items = useMemo(() => layout.assets.filter((a) => a.category === category), [layout, category]);
  const geometry = useDisposable(useMemo(() => (items.length ? modelGeometry(ASSET_MODELS[category]) : null), [category, items.length]));
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((a, i) => {
      dummy.position.set(...a.position);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  if (!geometry || !items.length) return null;
  return <instancedMesh key={items.length} ref={ref} args={[geometry, material, items.length]} />;
});

/** State rings under assets, one instanced draw with a colour per instance. */
const StatusRings = memo(function StatusRings({ layout, statuses }: { layout: FactoryLayout; statuses: Map<string, AssetStatus> }) {
  const withState = useMemo(() => layout.assets.filter((a) => statuses.has(a.assetId)), [layout, statuses]);
  const geometry = useDisposable(useMemo(() => new THREE.RingGeometry(1.0, 1.22, 48).rotateX(-Math.PI / 2), []));
  const material = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []));
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const c = new THREE.Color();
    withState.forEach((a, i) => {
      dummy.position.set(a.position[0], a.position[1] + 0.06, a.position[2]);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, c.set(STATE_COLOURS[statuses.get(a.assetId)!.state]));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [withState, statuses]);
  if (!withState.length) return null;
  return <instancedMesh key={withState.length} ref={ref} args={[geometry, material, withState.length]} renderOrder={3} />;
});

/** People: torso tinted by role (instance colours) + the rest of the figure; two draws for everyone. */
const People = memo(function People({ company, layout, material, walking }: { company: Company; layout: FactoryLayout; material: THREE.Material; walking: boolean }) {
  const torso = useDisposable(useMemo(() => modelGeometry(PERSON_TORSO), []));
  const rest = useDisposable(useMemo(() => modelGeometry(PERSON_REST), []));
  const torsoRef = useRef<THREE.InstancedMesh>(null);
  const restRef = useRef<THREE.InstancedMesh>(null);
  const n = layout.people.length;
  // A few people on the floor walk short routes (every other person, up to five).
  const walkers = useMemo(
    () => layout.people.map((p, i) => ({ i, p })).filter(({ p }, k) => k % 2 === 0 && layout.zones.find((z) => z.zoneId === p.zoneId)?.kind === 'floor').slice(0, 5).map(({ i }) => i),
    [layout],
  );
  const placeAll = (t: number | null) => {
    layout.people.forEach((p, i) => {
      const k = walkers.indexOf(i);
      if (t !== null && k >= 0) {
        const phase = t * 0.55 + k * 2.1;
        const dx = Math.sin(phase) * 0.85;
        dummy.position.set(p.position[0] + dx, p.position[1] + Math.abs(Math.sin(t * 5.5 + k)) * 0.03, p.position[2]);
        dummy.rotation.set(0, Math.cos(phase) >= 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      } else {
        dummy.position.set(...p.position);
        dummy.rotation.set(0, (i * 1.3) % (Math.PI * 2), 0);
      }
      dummy.updateMatrix();
      torsoRef.current?.setMatrixAt(i, dummy.matrix);
      restRef.current?.setMatrixAt(i, dummy.matrix);
    });
    for (const m of [torsoRef.current, restRef.current]) if (m) m.instanceMatrix.needsUpdate = true;
  };
  useLayoutEffect(() => {
    const c = new THREE.Color();
    placeAll(null);
    layout.people.forEach((p, i) => {
      const role = company.people.find((x) => x.id === p.personId)?.role;
      torsoRef.current?.setColorAt(i, c.set(role ? ROLE_GREYS[role] : '#9ea3a8'));
    });
    for (const m of [torsoRef.current, restRef.current]) {
      if (!m) continue;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, company, walking]);
  useFrame(() => {
    if (walking) placeAll(performance.now() / 1000);
  });
  if (!n) return null;
  return (
    <>
      <instancedMesh key={`t${n}`} ref={torsoRef} args={[torso, material, n]} />
      <instancedMesh key={`r${n}`} ref={restRef} args={[rest, material, n]} />
    </>
  );
});

const Vans = memo(function Vans({ layout, material }: { layout: FactoryLayout; material: THREE.Material }) {
  const geometry = useDisposable(useMemo(() => modelGeometry(VAN_PARTS), []));
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    layout.suppliers.forEach((s, i) => {
      dummy.position.set(...s.position);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [layout]);
  if (!layout.suppliers.length) return null;
  return <instancedMesh key={layout.suppliers.length} ref={ref} args={[geometry, material, layout.suppliers.length]} />;
});

/**
 * Cable routes (shared with the 2D plan): painted on the floor along the corridors, rising vertically to the cloud and
 * the internet. Shown when their layer is on, for the selection, or while a supplier's remote session is live;
 * faded to 15% when something else is selected. Three draws at most (normal, faded, highlighted).
 */
const CableRoutes = memo(function CableRoutes({
  routes,
  layout,
  internet,
  company,
  layers,
  selection,
  session,
  colour,
  hiColour,
}: {
  routes: Route[];
  layout: FactoryLayout;
  internet: Vec3;
  company: Company;
  layers: Layers;
  selection: Selection | null;
  session: string | null;
  colour: string;
  hiColour: string;
}) {
  const zoneOf = useMemo(() => new Map(company.assets.map((a) => [a.id, a.zoneId])), [company]);
  const groups = useMemo(() => {
    const touches = (r: Route) => {
      if (!selection) return false;
      if (selection.kind === 'asset' || selection.kind === 'supplier') return r.ids.includes(selection.id);
      if (selection.kind === 'zone') return [r.from, r.to].some((id) => zoneOf.get(id) === selection.id);
      return false;
    };
    const on = (r: Route) => (r.kind === 'supplier' ? layers.suppliers : r.kind === 'dataflow' ? layers.dataflows : layers.network);
    const out = { full: [] as Vec3[][], faded: [] as Vec3[][], hi: [] as Vec3[][] };
    for (const r of routes) {
      const live = session !== null && r.kind === 'supplier' && r.ids.includes(session);
      const vis = connectionVisibility(on(r), touches(r), selection !== null, live);
      if (vis === 'hidden') continue;
      const path = route3d(r, layout, internet);
      if (touches(r) || live) out.hi.push(path);
      else out[vis === 'faded' ? 'faded' : 'full'].push(path);
    }
    return out;
  }, [routes, layout, internet, layers, selection, session, zoneOf]);
  const full = useDisposable(useMemo(() => cableGeometry(groups.full, 0.14), [groups.full]));
  const faded = useDisposable(useMemo(() => cableGeometry(groups.faded, 0.14), [groups.faded]));
  const hi = useDisposable(useMemo(() => cableGeometry(groups.hi, 0.22), [groups.hi]));
  const fullMat = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ color: colour, toneMapped: false }), [colour]));
  const fadedMat = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.15, depthWrite: false, toneMapped: false }), [colour]));
  const hiMat = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ color: hiColour, toneMapped: false }), [hiColour]));
  const invalidate = useThree((st) => st.invalidate);
  useEffect(() => invalidate(), [full, faded, hi, invalidate]);
  return (
    <>
      {full && <mesh geometry={full} material={fullMat} renderOrder={2} />}
      {faded && <mesh geometry={faded} material={fadedMat} renderOrder={2} />}
      {hi && <mesh geometry={hi} material={hiMat} renderOrder={3} />}
    </>
  );
});

/** Factory life: remote-support sessions take turns; the live one shows moving dashes along overhead trays. */
const RemoteSessions = memo(function RemoteSessions({
  company,
  layout,
  hiColour,
  life,
  onActive,
}: {
  company: Company;
  layout: FactoryLayout;
  hiColour: string;
  life: boolean;
  onActive: (supplierId: string | null) => void;
}) {
  const remote = useMemo(
    () => company.suppliers.filter((s) => s.access === 'remoteSupport' && layout.suppliers.some((l) => l.supplierId === s.id && l.links.length)).map((s) => s.id),
    [company, layout],
  );
  const [active, setActive] = useState<string | null>(null);
  useFrame(() => {
    const a = life ? activeSupplier(remote, performance.now() / 1000) : null;
    if (a !== active) setActive(a);
  });
  useEffect(() => onActive(active), [active, onActive]);
  const links = useMemo(() => {
    const van = layout.suppliers.find((s) => s.supplierId === active);
    return van ? van.links.map((l) => ({ from: [van.position[0], 1.0, van.position[2]] as Vec3, to: [l.to[0], l.to[1] + 1.2, l.to[2]] as Vec3 })) : [];
  }, [layout, active]);
  return links.length > 0 ? <SessionLines links={links} colour={hiColour} /> : null;
});

const BADGE = { compromised: 'badge-alarm', atRisk: 'badge-warn', fixed: 'badge-ok bg-surface' } as const;

/** Compact state marker for narrow canvases: the shape alone, on a plate. */
function StateMark({ state }: { state: keyof typeof BADGE }) {
  return (
    <span className={`badge ${BADGE[state]} px-1 leading-4`}>
      <span aria-hidden="true">{STATE_MARK[state]}</span>
    </span>
  );
}

/** Outlines for every asset, person and van: one merged line geometry, one draw. */
const Outlines = memo(function Outlines({ layout, material, cloud = false }: { layout: FactoryLayout; material: THREE.Material; cloud?: boolean }) {
  const geometry = useDisposable(
    useMemo(() => {
      const models = new Map<string, THREE.BufferGeometry>();
      const get = (key: string, make: () => THREE.BufferGeometry) => {
        let g = models.get(key);
        if (!g) models.set(key, (g = make()));
        return g;
      };
      const items = [
        ...layout.assets
          .filter((a) => (a.category === 'Cloud') === cloud)
          .map((a) => ({ geometry: get(a.category, () => modelGeometry(ASSET_MODELS[a.category])), position: a.position })),
        ...(cloud ? [] : layout.suppliers.map((s) => ({ geometry: get('van', () => modelGeometry(VAN_PARTS)), position: s.position, rotationY: Math.PI / 2 }))),
      ];
      const merged = placedEdges(items);
      models.forEach((g) => g.dispose());
      return merged;
    }, [layout, cloud]),
  );
  return <lineSegments geometry={geometry} material={material} />;
});

/** Hazard-stripe floor markings around OT machinery (repeating stripe texture drawn once on a canvas). */
const HazardMarkings = memo(function HazardMarkings({ geometry, colours }: { geometry: THREE.BufferGeometry; colours: [string, string] }) {
  const texture = useDisposable(
    useMemo(() => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 16;
      const g = c.getContext('2d');
      if (g) {
        g.fillStyle = colours[0];
        g.fillRect(0, 0, 64, 16);
        g.fillStyle = colours[1];
        for (let x = -16; x < 80; x += 32) {
          g.beginPath();
          g.moveTo(x, 16);
          g.lineTo(x + 16, 0);
          g.lineTo(x + 32, 0);
          g.lineTo(x + 16, 16);
          g.fill();
        }
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    }, [colours]),
  );
  const material = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }), [texture]));
  return <mesh geometry={geometry} material={material} renderOrder={2} />;
});

/** The page font's family list from the CSS variable next/font sets, for drawing on canvases. */
function pageFont(): string {
  if (typeof document === 'undefined') return 'sans-serif';
  const v = getComputedStyle(document.documentElement).getPropertyValue('--font-archivo').trim();
  return v ? `${v}, sans-serif` : 'sans-serif';
}

/**
 * Floor signage plates (from the shop-floor signage direction): "01 OFFICE" painted on the floor at the front
 * of each area. Black on safety yellow in light mode, yellow on black in dark mode. Drawn once per area on a
 * canvas after the page font has loaded.
 */
const FloorSigns = memo(function FloorSigns({ layout, palette }: { layout: FactoryLayout; palette: FactoryPalette }) {
  const invalidate = useThree((st) => st.invalidate);
  const [fontReady, setFontReady] = useState(() => typeof document === 'undefined' || !document.fonts?.load);
  useEffect(() => {
    if (fontReady) return;
    let live = true;
    void document.fonts
      .load(`700 64px ${pageFont()}`)
      .catch(() => undefined)
      .then(() => live && setFontReady(true));
    return () => {
      live = false;
    };
  }, [fontReady]);
  const signs = useMemo(() => {
    if (!fontReady) return [];
    const family = pageFont();
    return layout.zones.map((z, i) => {
      const code = String(i + 1).padStart(2, '0');
      const name = z.name.split(/[,&]/)[0]!.trim().toUpperCase();
      const W = 1024;
      const H = 160;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d');
      let textW = W;
      if (g) {
        const ctx = g as CanvasRenderingContext2D & { fontStretch?: string };
        ctx.fillStyle = palette.plate.bg;
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = palette.plate.border;
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, W - 10, H - 10);
        ctx.fillStyle = palette.plate.fg;
        ctx.fillRect(0, 0, 170, H);
        if ('fontStretch' in ctx) ctx.fontStretch = 'condensed';
        ctx.textBaseline = 'middle';
        ctx.font = `700 104px ${family}`;
        ctx.fillStyle = palette.plate.bg;
        ctx.fillText(code, 22, H / 2 + 6);
        ctx.fillStyle = palette.plate.fg;
        let size = 108;
        ctx.font = `700 ${size}px ${family}`;
        while (ctx.measureText(name).width > W - 230 && size > 40) {
          size -= 4;
          ctx.font = `700 ${size}px ${family}`;
        }
        ctx.fillText(name, 200, H / 2 + 6);
        textW = Math.min(W, 200 + ctx.measureText(name).width + 40);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      // Crop the plate to the text so short names give short plates.
      tex.repeat.set(textW / W, 1);
      const r = z.rect;
      const plateW = Math.min(r.w - 1, 9, Math.max(3.6, (textW / W) * 11));
      const plateH = (plateW * H) / textW;
      return { id: z.zoneId, tex, w: plateW, h: plateH, x: r.x + 0.55 + plateW / 2, y: z.elevation + 0.06, z: r.z + r.d - 0.55 - plateH / 2 };
    });
  }, [layout, palette, fontReady]);
  useEffect(() => {
    invalidate();
    return () => signs.forEach((s) => s.tex.dispose());
  }, [signs, invalidate]);
  return (
    <>
      {signs.map((s) => (
        <mesh key={s.id} position={[s.x, s.y, s.z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
          <planeGeometry args={[s.w, s.h]} />
          <meshBasicMaterial map={s.tex} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
});

/** Ink corner brackets on the floor round highlighted assets (e.g. the assessor's sample). */
const Brackets = memo(function Brackets({ layout, ids, colour }: { layout: FactoryLayout; ids: Map<string, string>; colour: string }) {
  const geometry = useDisposable(
    useMemo(() => {
      const pos: number[] = [];
      const h = 1.25;
      const l = 0.5;
      for (const a of layout.assets) {
        if (!ids.has(a.assetId)) continue;
        const [x, y0, z] = a.position;
        const y = y0 + 0.08;
        for (const [sx, sz] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ] as const) {
          const cx = x + sx * h;
          const cz = z + sz * h;
          pos.push(cx, y, cz, cx - sx * l, y, cz, cx, y, cz, cx, y, cz - sz * l);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      return g;
    }, [layout, ids]),
  );
  const material = useDisposable(useMemo(() => new THREE.LineBasicMaterial({ color: colour }), [colour]));
  return <lineSegments geometry={geometry} material={material} renderOrder={4} />;
});

/** The assessor (Module C): a figure with a clipboard who walks to the station being tested. */
const Assessor = memo(function Assessor({ layout, at, reducedMotion, labels }: { layout: FactoryLayout; at: string | null; reducedMotion: boolean; labels: LabelsRef }) {
  const group = useRef<THREE.Group>(null);
  const invalidate = useThree((st) => st.invalidate);
  const b = layout.building;
  const entrance = useMemo<Vec3>(() => [b.x + b.w / 2, 0, b.z + b.d + 1.6], [b]);
  const target = useMemo<Vec3>(() => {
    const a = layout.assets.find((x) => x.assetId === at);
    // Cloud services are tested from an ordinary browser: the assessor waits at the entrance.
    if (a && a.position[1] < 1) return [a.position[0] + 1.3, a.position[1], a.position[2] + 1.3];
    return entrance;
  }, [layout, at, entrance]);
  const body = useDisposable(useMemo(() => modelGeometry([...PERSON_TORSO.map((p) => ({ ...p, color: '#2b3035' })), ...PERSON_REST, { geo: 'box', args: [0.26, 0.34, 0.03], offset: [0.22, 0.85, 0.2], color: '#f4f4f4' }]), []));
  const material = useDisposable(useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), []));
  const first = useRef(true);
  const path = useRef<THREE.Vector3[]>([]);
  useEffect(() => {
    const g = group.current;
    if (!g) return;
    if (first.current || reducedMotion) {
      g.position.set(...target);
      path.current = [];
      first.current = false;
    } else {
      // Walk the aisles: out to the walkway along the front of the building, along it, then in to the station.
      const aisle = b.z + b.d + 0.9;
      const t = new THREE.Vector3(...target);
      const via = Math.abs(g.position.z - t.z) < 0.5 && Math.abs(g.position.x - t.x) < 3 ? [] : [new THREE.Vector3(g.position.x, 0, aisle), new THREE.Vector3(t.x, 0, aisle)];
      path.current = [...via, t];
    }
    invalidate();
  }, [target, reducedMotion, invalidate, b]);
  useFrame((_, dt) => {
    const g = group.current;
    const next = path.current[0];
    if (!g || !next) return;
    const d = g.position.distanceTo(next);
    if (d < 0.05) {
      g.position.copy(next);
      path.current.shift();
      invalidate();
      return;
    }
    const step = Math.min(d, Math.min(dt, 0.1) * 8);
    const dir = next.clone().sub(g.position).normalize();
    g.position.addScaledVector(dir, step);
    g.rotation.y = Math.atan2(dir.x, dir.z);
    // A slight step bob while walking.
    g.position.y = next.y + Math.abs(Math.sin(performance.now() / 120)) * 0.04;
    invalidate();
  });
  return (
    <group ref={group}>
      <mesh geometry={body} material={material} scale={1.25} />
      <Html portal={labels as React.RefObject<HTMLElement>} position={[0, 2.2, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[30, 20]}>
        <span className="badge border-fg bg-fg text-bg">Assessor</span>
      </Html>
    </group>
  );
});

/** Auto-tour: after a quiet spell with no input, the camera slowly circles the factory until someone moves. */
function AutoTour({ controls, enabled }: { controls: React.RefObject<CameraControls | null>; enabled: boolean }) {
  const invalidate = useThree((st) => st.invalidate);
  const last = useRef(0);
  const IDLE = 12;
  useEffect(() => {
    if (!enabled) return;
    last.current = performance.now() / 1000;
    const bump = () => (last.current = performance.now() / 1000);
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    // Render on demand: wake the frame loop once the idle time has passed.
    const id = window.setInterval(() => performance.now() / 1000 - last.current > IDLE && invalidate(), 1000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, bump));
      window.clearInterval(id);
    };
  }, [enabled, invalidate]);
  useFrame((_, dt) => {
    if (!enabled || performance.now() / 1000 - last.current <= IDLE) return;
    void controls.current?.rotate(Math.min(dt, 0.1) * 0.12, 0, false);
    invalidate();
  });
  return null;
}

