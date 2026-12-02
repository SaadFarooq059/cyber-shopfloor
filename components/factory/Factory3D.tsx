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
import { CameraControls, ContactShadows, Environment, Html, Lightformer } from '@react-three/drei';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { Company } from '@/lib/schema/company';
import type { AssetStatus } from '@/lib/engine/progress';
import type { FactoryLayout, Rect, Vec3 } from '@/lib/factory/layout';
import { CAR_PARTS, GATE_PARTS, MODELS, PERSON_REST, PERSON_TORSO, PROPS, VAN_PARTS, VEST_PARTS, type Part } from './models';
import { arrangeAssets, fillerProps, type Arranged, type ModelKey, type PropKey } from '@/lib/factory/arrange';
import { siteExtras, type SiteExtras } from '@/lib/factory/site';
import { barGeometry, buildingGeometry, cableGeometry, cloudRoute3d, edgesOf, hazardFrameGeometry, modelGeometry, placedEdges, route3d, siteGeometry } from './geometry';
import { computeRoutes, type Route, type RoutingResult } from '@/lib/factory/routing';
import { ALL_SITE_LAYERS, connectionVisibility, type Layers } from '@/lib/factory/layers';
import { RISK_TEXT, SCOPE_TEXT, type AssetOverlay, type ZoneRisk } from '@/lib/factory/overlays';
import type { CeBadge } from '@/lib/ce/status';
import { CeBadgeRow } from './CeBadges';
import { PALETTE, ROLE_GREYS, STATE_COLOURS, STATE_MARK, type FactoryPalette } from './palette';
import type { Selection } from './types';
import { suspendLife, useMotionSettings } from '@/lib/client/motion';
import { softwareWebGL } from '@/lib/client/env';
import { internetPoint } from '@/lib/factory/network';
import { LabelsContext } from './labelsContext';
import { Conveyors, DeliveryVan, Float, Forklifts, LifeClock, Machines, NetworkFlow, SessionLines, activeSupplier, type MachineAt } from './life';
import { LabelDeclutter } from './LabelDeclutter';
import { createGovernor, lowerTier, parseTier, type Tier } from '@/lib/client/quality';
import { logView } from '@/lib/client/viewLog';
import { fxBusyNow } from '@/lib/client/fxBusy';
import { Cloud3D } from './Cloud3D';
import { buildLayout } from '@/lib/factory/layout';
import { fitPoints } from '@/lib/factory/camera';
import { pageFont } from './canvasText';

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
  /** Risk overlay: tint, pattern and a label per area. */
  risk?: Map<string, ZoneRisk>;
  /** Cyber Essentials control badges per device: above the selected device, and on every device with the CE controls layer. */
  ceBadges?: Map<string, CeBadge[]>;
  /** Filled in with camera controls (fly to a spot, move, turn, zoom) for search, the mini-map and the tour. */
  cameraRef?: React.MutableRefObject<FactoryCamera | null>;
  /** Camera target and position on the ground (x, z), and heading, whenever the camera moves. */
  onCamera?: (c: { target: [number, number]; position: [number, number]; azimuth: number }) => void;
  /** Called when WebGL can't be (re)started after retrying, so the page can fall back to the 2D plan. */
  onGlFailed?: (reason: string) => void;
};

export type FactoryCamera = {
  flyTo: (x: number, z: number, y?: number, radius?: number) => void;
  moveTarget: (x: number, z: number) => void;
  rotate: (azimuth: number, polar: number) => void;
  zoom: (factor: number) => void;
  truck: (x: number, z: number) => void;
};

type Quality = Tier;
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

/** How many times a lost WebGL context is retried (a fresh canvas each time) before the page shows the 2D plan. */
const GL_RETRIES = 3;

export default function Factory3D(props: Factory3DProps) {
  // Software WebGL (no GPU) starts in Low; otherwise High, stepping down a tier after sustained slow frames.
  const [quality, setQuality] = useState<Quality>(() => {
    // ?quality=high|standard|low in the address forces a tier (design screenshots, measuring).
    const forced = typeof window === 'undefined' ? null : parseTier(new URLSearchParams(window.location.search).get('quality'));
    return forced ?? (softwareWebGL() ? 'low' : 'high');
  });
  // Antialiasing is fixed when the WebGL context is created; tier changes never recreate the canvas (doing that
  // used to look like a lost context and sent the page to 2D).
  const [antialias] = useState(() => quality === 'high');
  const tierNow = useRef(quality);
  useEffect(() => {
    tierNow.current = quality;
  }, [quality]);
  const dropTier = useCallback((reason: string) => {
    const q = tierNow.current;
    const next = lowerTier(q);
    if (next === q) return;
    tierNow.current = next;
    logView({ kind: 'quality', from: q, to: next, reason });
    setQuality(next);
  }, []);
  const sky = PALETTE[props.theme].sky;
  const { settings, suspended } = useMotionSettings();
  const visible = usePageVisible();
  const lifeOn = props.life !== false && settings.life && !suspended && !props.reducedMotion && visible;
  const tourOn = (props.autoTour ?? settings.tour) && !props.reducedMotion && visible;
  const [introPlaying, setIntroPlaying] = useState(false);
  // Labels render into this overlay we own, rather than R3F's wrapper element: avoids a DOM removal conflict on unmount.
  const labels = useRef<HTMLDivElement>(null);
  // WebGL context loss (GPU reset, driver update, too many tabs): wait for the browser to restore it, then start a
  // fresh canvas; if it isn't restored within a few seconds, start a fresh canvas anyway. Only after GL_RETRIES
  // failed attempts does the page fall back to 2D. Losses we cause ourselves (an old canvas being disposed) are ignored.
  const [glKey, setGlKey] = useState(0);
  const [glLost, setGlLost] = useState(false);
  const retries = useRef(0);
  const disposing = useRef(false);
  const liveCanvas = useRef<HTMLCanvasElement | null>(null);
  const ownCamera = useRef<FactoryCamera | null>(null);
  const cameraRef = props.cameraRef ?? ownCamera;
  const onGlFailed = props.onGlFailed;
  const freshCanvas = useCallback((reason: string) => {
    disposing.current = true;
    logView({ kind: 'gl', to: 'new canvas', reason });
    setGlKey((k) => k + 1);
  }, []);
  useEffect(() => {
    if (!glLost) return;
    const t = window.setTimeout(() => {
      retries.current += 1;
      if (retries.current > GL_RETRIES) {
        logView({ kind: 'gl', to: 'failed', reason: `context not recovered after ${GL_RETRIES} attempts` });
        onGlFailed?.('WebGL context lost and not recovered');
        return;
      }
      setGlLost(false);
      freshCanvas(`context not restored by the browser (attempt ${retries.current} of ${GL_RETRIES})`);
    }, 3000);
    return () => window.clearTimeout(t);
  }, [glLost, onGlFailed, freshCanvas]);
  // A canvas that has kept working for a while clears the retry count.
  useEffect(() => {
    if (glLost) return;
    const t = window.setTimeout(() => (retries.current = 0), 15000);
    return () => window.clearTimeout(t);
  }, [glLost, glKey]);
  useEffect(
    () => () => {
      disposing.current = true;
    },
    [],
  );
  const keys = (e: React.KeyboardEvent) => {
    const cam = cameraRef.current;
    if (!cam || props.interactive === false) return;
    const step = e.shiftKey ? 0.35 : 0.15;
    const act: Record<string, () => void> = {
      ArrowLeft: () => cam.rotate(step, 0),
      ArrowRight: () => cam.rotate(-step, 0),
      ArrowUp: () => cam.rotate(0, step * 0.6),
      ArrowDown: () => cam.rotate(0, -step * 0.6),
      '+': () => cam.zoom(0.8),
      '=': () => cam.zoom(0.8),
      '-': () => cam.zoom(1.25),
      _: () => cam.zoom(1.25),
      w: () => cam.truck(0, -2),
      s: () => cam.truck(0, 2),
      a: () => cam.truck(-2, 0),
      d: () => cam.truck(2, 0),
    };
    const f = act[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (f) {
      e.preventDefault();
      f();
    }
  };
  return (
    <div
      className={`relative h-full w-full outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[var(--focus)] ${props.interactive === false ? 'pointer-events-none' : ''}`}
      style={{ background: `linear-gradient(180deg, ${sky[0]} 0%, ${sky[1]} 62%)` }}
      data-quality={quality}
      data-life={lifeOn ? '1' : '0'}
      data-testid="factory-3d"
      {...(props.interactive === false
        ? {}
        : { tabIndex: 0, role: 'group', 'aria-label': '3D view. Arrow keys turn the camera, plus and minus zoom, W A S D move. The list beside the picture has everything as text.', onKeyDown: keys })}
    >
      {glLost && (
        <p className="absolute inset-x-0 top-2 z-10 mx-auto w-fit border border-border-strong bg-surface px-2 py-1 text-sm" role="status">
          The 3D view paused while the graphics restarted…
        </p>
      )}
      <Canvas
        // A new canvas only after a lost context (never for a quality change).
        key={glKey}
        onCreated={({ gl }) => {
          const el = gl.domElement;
          liveCanvas.current = el;
          disposing.current = false;
          el.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            // Disposing an old canvas forces its context to be lost: that isn't a failure.
            if (disposing.current || el !== liveCanvas.current) return;
            logView({ kind: 'gl', to: 'lost', reason: 'webglcontextlost event' });
            setGlLost(true);
          });
          el.addEventListener('webglcontextrestored', () => {
            if (disposing.current || el !== liveCanvas.current) return;
            logView({ kind: 'gl', to: 'restored', reason: 'webglcontextrestored event' });
            setGlLost(false);
            freshCanvas('context restored by the browser');
          });
        }}
        dpr={quality === 'high' ? [1, 1.5] : 1}
        frameloop="demand"
        shadows={false}
        camera={{ position: [0, 32, 36], fov: 45, near: 0.5, far: 400 }}
        gl={{ antialias, powerPreference: 'high-performance', alpha: true, preserveDrawingBuffer: true }}
        onPointerMissed={() => props.onSelect(null)}
        // Touch gestures (one finger turns, two pinch and pan) go to the camera, not the page.
        style={{ touchAction: 'none' }}
        aria-hidden="true"
      >
        <Scene {...props} cameraRef={cameraRef} labels={labels} quality={quality} lifeOn={lifeOn} tourOn={tourOn} onIntro={setIntroPlaying} onSlow={dropTier} />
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
  layout: layoutIn,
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
  risk,
  ceBadges,
  cameraRef,
  onCamera,
  onSlow,
}: Factory3DProps & { labels: LabelsRef; quality: Quality; lifeOn: boolean; tourOn: boolean; onIntro: (playing: boolean) => void; onSlow: (reason: string) => void }) {
  const P = PALETTE[theme];
  const L = layers ?? ALL_SITE_LAYERS;
  const legacy = !layers;
  // The scene's positions (cloud services on the floating cloud); routes are planned on the 2D plan's positions.
  const layout = useMemo(() => (layoutIn.view === 'scene' ? layoutIn : buildLayout(company, 'scene')), [layoutIn, company]);
  const routes = useMemo(() => (routing ?? computeRoutes(company, layoutIn.view === 'plan' ? layoutIn : buildLayout(company))).routes, [routing, company, layoutIn]);
  const cloud = layout.cloud;
  const tileIds = useMemo(() => new Set<string>(cloud?.scene.shape.tiles.map((t) => t.assetId) ?? []), [cloud]);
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
    let y = focusBox ? focusBox.y : zone ? zone.elevation : 0;
    let cx = r.x + r.w / 2;
    let cz = r.z + r.d / 2;
    const vfov = (45 * Math.PI) / 180;
    const aspect = Math.max(0.3, viewport.width / Math.max(1, viewport.height));
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const fit = Math.max(r.w / 2 / Math.tan(hfov / 2), (r.d * 0.8) / 2 / Math.tan(vfov / 2));
    let dist = fit * (zone || focusBox ? 1.3 : interactive ? 1.2 : 0.92) + 3;
    // The whole site, or the cloud: fit the ground's corners and the floating cloud on screen, whatever the screen shape.
    const box = cloud?.scene.place.box;
    const corners = (min: [number, number, number], max: [number, number, number]) =>
      [min[0], max[0]].flatMap((x) => [min[1], max[1]].flatMap((yy) => [min[2], max[2]].map((zz) => [x, yy, zz] as [number, number, number])));
    const pts = !focusBox && !zone ? [...corners([r.x, 0, r.z], [r.x + r.w, 0.5, r.z + r.d]), ...(box ? corners(box.min, box.max) : [])] : zone?.kind === 'cloud' && box ? corners(box.min, box.max) : null;
    if (pts) {
      const f = fitPoints(pts, vfov, aspect, zone ? 1.25 : interactive ? 1.08 : 0.94);
      [cx, y, cz] = f.target;
      dist = f.distance / Math.hypot(0.12, 0.72, 0.66);
    }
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

  // Camera limits: never under the floor, never too close or flown away; the target stays over the site.
  const extent = useMemo(() => siteExtras(layout).extent, [layout]);
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const pad = 6;
    c.setBoundary(new THREE.Box3(new THREE.Vector3(extent.x - pad, -1, extent.z - pad), new THREE.Vector3(extent.x + extent.w + pad, 14, extent.z + extent.d + pad)));
    c.maxDistance = Math.max(40, Math.max(extent.w, extent.d) * 2.4);
  }, [extent]);
  // The camera handle for search, the mini-map, the tour and keyboard controls.
  useEffect(() => {
    if (!cameraRef) return;
    const anim = !reducedMotion;
    cameraRef.current = {
      flyTo: (x, z, y = 0, radius = 3) => {
        const dist = radius * 2.4 + 5;
        void controls.current?.setLookAt(x + dist * 0.12, y + dist * 0.72, z + dist * 0.66, x, y, z, anim);
      },
      moveTarget: (x, z) => void controls.current?.moveTo(x, 0, z, anim),
      rotate: (az, pol) => void controls.current?.rotate(az, pol, anim),
      zoom: (f) => void controls.current?.dollyTo((controls.current?.distance ?? 30) * f, anim),
      truck: (x, z) => void controls.current?.truck(x, z, anim),
    };
    return () => {
      if (cameraRef) cameraRef.current = null;
    };
  }, [cameraRef, reducedMotion]);
  const lastCam = useRef({ t: 0, key: '' });
  const tmpV = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    if (!onCamera || !controls.current) return;
    const now = performance.now();
    if (now - lastCam.current.t < 120) return;
    controls.current.getTarget(tmpV);
    const key = `${tmpV.x.toFixed(1)},${tmpV.z.toFixed(1)},${camera.position.x.toFixed(1)},${camera.position.z.toFixed(1)}`;
    if (key === lastCam.current.key) return;
    lastCam.current = { t: now, key };
    onCamera({ target: [tmpV.x, tmpV.z], position: [camera.position.x, camera.position.z], azimuth: controls.current.azimuthAngle });
  });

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
  // Standard (PBR) materials so the Lightformer environment gives soft, even light with real value contrast.
  // Big flat surfaces (site, building) use the cheaper Lambert shading: they fill most of the screen.
  // Low quality (slow devices): Lambert everywhere, no environment lighting, contact shadows or filler props.
  const rich = quality !== 'low';
  const vertexMat = useDisposable(
    useMemo(() => (rich ? new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.82, metalness: 0.04 }) : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })), [rich]),
  );
  const flatMat = useDisposable(useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), []));
  const edgeMat = useDisposable(useMemo(() => new THREE.LineBasicMaterial({ color: P.edge }), [P.edge]));
  const hitMat = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ visible: false }), []));

  // Static geometry
  // Ground is merged into the building geometry (same material, one draw).
  const building = useDisposable(useMemo(() => buildingGeometry(layout, theme), [layout, theme]));
  const buildingEdges = useDisposable(useMemo(() => edgesOf(building), [building]));
  const site = useDisposable(useMemo(() => siteGeometry(layout, theme), [layout, theme]));
  const extras = useMemo(() => siteExtras(layout), [layout]);
  const arranged = useMemo(() => arrangeAssets(company, layout), [company, layout]);
  const props3d = useMemo(() => fillerProps(layout, arranged), [layout, arranged]);
  const hazard = useDisposable(
    useMemo(() => hazardFrameGeometry(layout.assets.filter((a) => a.category === 'OT').map((a) => ({ position: a.position, half: arranged.get(a.assetId)?.half }))), [layout, arranged]),
  );
  const fieldZones = useMemo(() => new Set(layout.zones.filter((z) => z.kind === 'field').map((z) => z.zoneId)), [layout]);
  // Sensors in customers' hired units sit on the cabin roofs.
  const lift = useMemo(() => new Map(layout.assets.filter((a) => fieldZones.has(a.zoneId) && a.category === 'IoT').map((a) => [a.assetId, 2.25])), [layout, fieldZones]);
  const units = useMemo(() => {
    const byModel = new Map<ModelKey, UnitInstance[]>();
    for (const a of layout.assets) {
      const ar = arranged.get(a.assetId);
      if (!ar || tileIds.has(a.assetId)) continue;
      const list = byModel.get(ar.model) ?? byModel.set(ar.model, []).get(ar.model)!;
      for (const u of ar.units) list.push({ x: u.x, y: a.position[1] + (lift.get(a.assetId) ?? 0), z: u.z, rotY: u.rotY, scale: ar.scale });
    }
    return byModel;
  }, [layout, arranged, lift, tileIds]);

  return (
    <>
      <CameraControls ref={controls} enabled={interactive} minDistance={4} maxDistance={120} minPolarAngle={0.12} maxPolarAngle={Math.PI / 2.3} smoothTime={reducedMotion ? 0 : 0.45} />
      {risk && <RiskTint layout={layout} risk={risk} labels={labels} />}

      {/* Light: a studio-style environment built from Lightformers (no downloaded HDRI), a key light for value contrast */}
      {rich && (
        <Environment frames={1} resolution={64} environmentIntensity={theme === 'dark' ? 0.55 : 0.85}>
          <Lightformer form="rect" intensity={2.2} position={[0, 12, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[30, 30, 1]} />
          <Lightformer form="rect" intensity={1.1} position={[-14, 5, 8]} rotation={[0, Math.PI / 2.5, 0]} scale={[14, 6, 1]} />
          <Lightformer form="rect" intensity={0.8} position={[14, 4, -6]} rotation={[0, -Math.PI / 2.5, 0]} scale={[14, 6, 1]} />
          <Lightformer form="ring" intensity={0.6} position={[0, 3, 16]} scale={6} />
        </Environment>
      )}
      <ambientLight intensity={rich ? (theme === 'dark' ? 0.55 : 0.35) : theme === 'dark' ? 1.3 : 1.1} />
      <directionalLight position={[16, 30, 22]} intensity={theme === 'dark' ? 1.0 : 1.35} />
      {quality === 'high' && (
        <ContactShadows
          key={`${L.devices}-${L.people}-${theme}-${layout.zones.length}`}
          position={[extras.extent.x + extras.extent.w / 2, 0.085, extras.extent.z + extras.extent.d / 2]}
          scale={[extras.extent.w + 4, extras.extent.d + 4]}
          far={3}
          blur={2.4}
          opacity={theme === 'dark' ? 0.7 : 0.42}
          resolution={quality === 'high' ? 1024 : 512}
          frames={1}
        />
      )}

      {/* Site: grass, verges, the road and gate, the yard with van bays, the car park */}
      <mesh geometry={site} material={flatMat} />
      <SiteFurniture extras={extras} material={vertexMat} theme={theme} />

      {/* Building: one merged mesh, plus its outlines */}
      <mesh geometry={building} material={flatMat} />
      <lineSegments geometry={buildingEdges} material={edgeMat} />
      {hazard && <HazardMarkings geometry={hazard} colours={P.hazard} />}
      {L.areas && <FloorSigns layout={layout} palette={P} />}
      {/* The cloud: one pictogram above the back of the building, floating very slowly while Factory life is on */}
      {cloud && (
        <Float active={lifeOn}>
          <Cloud3D
            design={cloud}
            theme={theme}
            palette={P}
            statuses={statuses}
            showSign={L.areas}
            showTiles={L.devices || (selectedAsset !== null && tileIds.has(selectedAsset))}
            zoneActive={cloud.zoneIds.some((id) => id === activeZoneId || hover === `zone:${id}`)}
            activeTiles={new Set([selectedAsset, hover].filter((x): x is string => !!x && tileIds.has(x)))}
            pickZone={pick({ kind: 'zone', id: cloud.zoneId })}
            pickTile={(id) => pick({ kind: 'asset', id })}
            hoverOn={hoverOn}
            hoverOff={hoverOff}
          />
        </Float>
      )}
      <CustomerSites layout={layout} arranged={arranged} material={vertexMat} theme={theme} />
      {rich && <Props props={props3d} material={vertexMat} theme={theme} />}

      {/* Factory life: production, goods in and out, and data moving round the network */}
      <Machines layout={layout} material={vertexMat} life={lifeOn} machineAt={machineAt} arranged={arranged} />
      {lifeOn && (
        <>
          <LifeClock onSlow={quality === 'low' ? pauseLife : undefined} />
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
      {/* Automatic quality: only while frames run continuously (Factory life), never while the camera moves or an
          effect plays, and only ever between 3D tiers */}
      {lifeOn && quality !== 'low' && <TierGovernor controls={controls} busy={() => introState.current === 'playing'} onDrop={onSlow} />}
      <LabelDeclutter labels={labels} />
      <LabelsContext.Provider value={labels as React.RefObject<HTMLElement | null>}>{children}</LabelsContext.Provider>

      {/* Zone highlight (hover/selection) and hit areas */}
      {[activeZone, hoverZone !== activeZone ? hoverZone : undefined].map((z, i) =>
        z && z.kind !== 'cloud' ? (
          <mesh key={i} position={[z.rect.x + z.rect.w / 2, z.elevation + 0.06, z.rect.z + z.rect.d / 2]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
            <planeGeometry args={[z.rect.w - 0.2, z.rect.d - 0.2]} />
            <meshBasicMaterial color={P.select} transparent opacity={i === 0 ? 0.12 : 0.06} depthWrite={false} />
          </mesh>
        ) : null,
      )}
      {layout.zones.filter((z) => z.kind !== 'cloud').map((z) => (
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
        [...units.entries()].map(([model, list]) => {
          return list.length ? <ModelInstances key={model} model={model} units={list} material={vertexMat} theme={theme} /> : null;
        })}
      {L.devices && <StatusRings layout={layout} statuses={statuses} arranged={arranged} lift={lift} skip={tileIds} />}
      {L.devices && <Outlines units={units} material={edgeMat} theme={theme} />}
      <VanOutlines layout={layout} material={edgeMat} />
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
        lifeOn={lifeOn}
      />
      {highlight && <Brackets layout={layout} ids={highlight} colour={P.select} arranged={arranged} />}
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
        const ceRow = ceBadges?.get(a.assetId);
        const showCe = !!ceRow && (selected || (L.ce && (!compact || showName)));
        const ar = arranged.get(a.assetId);
        // Cloud tiles draw their own hit box and frames (Cloud3D); their labels sit just above the tile.
        const tile = tileIds.has(a.assetId);
        const size = tile ? { hw: 0, hd: 0, h: 0, r: 0 } : { hw: ar?.half[0] ?? 0.9, hd: ar?.half[1] ?? 0.7, h: ar?.height ?? 1.8, r: Math.max(ar?.half[0] ?? 1, ar?.half[1] ?? 1) + 0.3 };
        return (
          <group key={a.assetId} position={[a.position[0], a.position[1] + (lift.get(a.assetId) ?? 0), a.position[2]]}>
            {!tile && (
            <mesh position={[0, size.h / 2, 0]} material={hitMat} onClick={pick({ kind: 'asset', id: a.assetId })} onPointerOver={hoverOn(a.assetId)} onPointerOut={hoverOff}>
              <boxGeometry args={[size.hw * 2 + 0.4, size.h + 0.2, size.hd * 2 + 0.4]} />
            </mesh>
            )}
            {!tile && (selected || hovered) && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 0]} renderOrder={4}>
                <ringGeometry args={[size.r + 0.15, size.r + (selected ? 0.38 : 0.28), 48]} />
                <meshBasicMaterial color={P.select} transparent opacity={selected ? 1 : 0.6} depthWrite={false} />
              </mesh>
            )}
            {(status || showName || highlight?.has(a.assetId) || chips.length > 0 || showCe) && (
              <Html portal={labels as React.RefObject<HTMLElement>} position={[0, size.h + (tile ? 0.45 : 0.55), 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[20, 10]}>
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
                  {showCe && <CeBadgeRow badges={ceRow!} />}
                </div>
              </Html>
            )}
          </group>
        );
      })}

      {/* People */}
      {L.people && <People company={company} layout={layout} material={vertexMat} walking={lifeOn} theme={theme} />}
      {L.people && layout.people.map((p) => {
        const sel = selection?.kind === 'person' && selection.id === p.personId;
        const show = sel || hover === `person:${p.personId}`;
        return (
          <group key={p.personId} position={p.position}>
            <mesh position={[0, 0.95, 0]} material={hitMat} onClick={pick({ kind: 'person', id: p.personId })} onPointerOver={hoverOn(`person:${p.personId}`)} onPointerOut={hoverOff}>
              <cylinderGeometry args={[0.5, 0.5, 1.95, 8]} />
            </mesh>
            {sel && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]}>
                <ringGeometry args={[0.5, 0.66, 32]} />
                <meshBasicMaterial color={P.select} />
              </mesh>
            )}
            {show && (
              <Html portal={labels as React.RefObject<HTMLElement>} position={[0, 2.3, 0]} center style={{ pointerEvents: 'none' }}>
                <span data-label={`person:${p.personId}`} data-priority="5" className="whitespace-nowrap border border-fg bg-surface px-1.5 text-xs font-semibold text-fg">{company.people.find((x) => x.id === p.personId)?.name}</span>
              </Html>
            )}
          </group>
        );
      })}

      {/* Suppliers: vans always parked in their bays; only their access lines follow the Suppliers layer or a selection */}
      <Vans layout={layout} material={vertexMat} theme={theme} />
      <RemoteSessions company={company} layout={layout} hiColour={P.select} life={lifeOn && (legacy || L.suppliers)} onActive={setSession} />
      {layout.suppliers.map((s) => {
        const supplier = company.suppliers.find((x) => x.id === s.supplierId);
        const sel = s.supplierId === selectedSupplier;
        const live = session === s.supplierId;
        // Names stay off the busy default view: shown with the Suppliers layer, on selection, hover or a live session.
        const named = L.suppliers || sel || live || hover === `sup:${s.supplierId}`;
        return (
          <group key={s.supplierId}>
            <mesh position={[s.position[0], 0.8, s.position[2]]} material={hitMat} onClick={pick({ kind: 'supplier', id: s.supplierId })} onPointerOver={hoverOn(`sup:${s.supplierId}`)} onPointerOut={hoverOff}>
              <boxGeometry args={[1.4, 1.7, 2.8]} />
            </mesh>
            {(interactive || live) && named && (!compact || sel || live || hover === `sup:${s.supplierId}`) && (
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

type UnitInstance = { x: number; y: number; z: number; rotY: number; scale: number };

/** Every unit of one model (desks, machines, racks…) as a single InstancedMesh: one draw call per model. */
const ModelInstances = memo(function ModelInstances({ model, units, material, theme }: { model: ModelKey; units: UnitInstance[]; material: THREE.Material; theme: 'light' | 'dark' }) {
  const geometry = useDisposable(useMemo(() => modelGeometry(MODELS[model], theme), [model, theme]));
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    units.forEach((u, i) => {
      dummy.position.set(u.x, u.y, u.z);
      dummy.rotation.set(0, u.rotY, 0);
      dummy.scale.setScalar(u.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    dummy.scale.setScalar(1);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [units, geometry]);
  if (!units.length) return null;
  return <instancedMesh key={`${units.length}-${theme}`} ref={ref} args={[geometry, material, units.length]} />;
});

/** Decorative props (desks, racking, pallets…) on free floor: one draw per prop type, never interactive. */
const Props = memo(function Props({ props, material, theme }: { props: { model: PropKey; x: number; z: number; rotY: number }[]; material: THREE.Material; theme: 'light' | 'dark' }) {
  const groups = useMemo(() => {
    const m = new Map<PropKey, { x: number; z: number; rotY: number }[]>();
    for (const p of props) (m.get(p.model) ?? m.set(p.model, []).get(p.model)!).push(p);
    return [...m.entries()];
  }, [props]);
  return (
    <>
      {groups.map(([model, list]) => (
        <PropInstances key={model} parts={PROPS[model]} items={list} material={material} theme={theme} />
      ))}
    </>
  );
});

function PropInstances({ parts, items, material, theme, y = 0 }: { parts: Part[]; items: { x: number; z: number; rotY: number; scale?: number }[]; material: THREE.Material; theme: 'light' | 'dark'; y?: number }) {
  const geometry = useDisposable(useMemo(() => modelGeometry(parts, theme), [parts, theme]));
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((p, i) => {
      dummy.position.set(p.x, y, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.setScalar(p.scale ?? 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    dummy.scale.setScalar(1);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, geometry, y]);
  if (!items.length) return null;
  return <instancedMesh key={`${items.length}-${theme}`} ref={ref} args={[geometry, material, items.length]} />;
}

/** The gate barrier on the site entrance and the parked cars. */
const SiteFurniture = memo(function SiteFurniture({ extras, material, theme }: { extras: SiteExtras; material: THREE.Material; theme: 'light' | 'dark' }) {
  const cars = useMemo(() => extras.cars.map(([x, z], i) => ({ x, z, rotY: i % 2 ? Math.PI : 0, scale: 0.85 })), [extras]);
  const gate = useMemo(() => [{ x: extras.gate[0], z: extras.gate[1], rotY: 0 }], [extras]);
  // Fence along the yard edge facing the road, with a gap for the gate.
  const fence = useMemo(() => {
    const out: { x: number; z: number; rotY: number }[] = [];
    for (let z = extras.yard.z + 0.4; z < extras.yard.z + extras.yard.d - 0.2; z += 1.6) if (z < extras.gate[1] - 0.4 || z > extras.gate[1] + 4.3) out.push({ x: extras.fenceX, z, rotY: 0 });
    return out;
  }, [extras]);
  return (
    <>
      <PropInstances parts={CAR_PARTS} items={cars} material={material} theme={theme} />
      <PropInstances parts={GATE_PARTS} items={gate} material={material} theme={theme} />
      <PropInstances parts={PROPS.fencePost} items={fence} material={material} theme={theme} />
    </>
  );
});

/**
 * Customer sites: a separate little diorama. Hired portable cabins (each sensor sits on a cabin roof), a perimeter
 * fence, and a couple of extra cabins where there's room.
 */
const CustomerSites = memo(function CustomerSites({ layout, arranged, material, theme }: { layout: FactoryLayout; arranged: Map<string, Arranged>; material: THREE.Material; theme: 'light' | 'dark' }) {
  const { cabins, fence } = useMemo(() => {
    const cabins: { x: number; z: number; rotY: number }[] = [];
    const fence: { x: number; z: number; rotY: number }[] = [];
    for (const z of layout.zones.filter((x) => x.kind === 'field')) {
      const r = z.rect;
      const taken: { x: number; z: number }[] = [];
      for (const a of layout.assets.filter((x) => x.zoneId === z.zoneId)) {
        const ar = arranged.get(a.assetId);
        for (const u of ar?.units ?? []) {
          if (a.category === 'IoT') cabins.push({ x: u.x, z: u.z, rotY: 0 });
          taken.push({ x: u.x, z: u.z });
        }
      }
      // Extra cabins along the site, away from devices.
      for (let x = r.x + 2.4; x < r.x + r.w - 2; x += 4.2) {
        if (cabins.length > 12) break;
        const zz = r.z + r.d / 2;
        if (taken.some((t) => Math.abs(t.x - x) < 3.6 && Math.abs(t.z - zz) < 3)) continue;
        if ((Math.round(x * 10) >> 2) % 3 === 0) continue;
        cabins.push({ x, z: zz, rotY: 0 });
        taken.push({ x, z: zz });
      }
      for (let x = r.x + 0.2; x <= r.x + r.w - 0.2; x += 1.5) fence.push({ x, z: r.z + 0.2, rotY: 0 }, { x, z: r.z + r.d - 0.2, rotY: 0 });
      for (let zz = r.z + 1.7; zz < r.z + r.d - 1.4; zz += 1.5) fence.push({ x: r.x + 0.2, z: zz, rotY: 0 }, { x: r.x + r.w - 0.2, z: zz, rotY: 0 });
    }
    return { cabins, fence };
  }, [layout, arranged]);
  return (
    <>
      <PropInstances parts={PROPS.cabin} items={cabins} material={material} theme={theme} y={0.06} />
      <PropInstances parts={PROPS.fencePost} items={fence} material={material} theme={theme} y={0.06} />
    </>
  );
});

/** State rings round each device's cluster, one instanced draw with a colour per instance. */
const StatusRings = memo(function StatusRings({ layout, statuses, arranged, lift, skip }: { layout: FactoryLayout; statuses: Map<string, AssetStatus>; arranged: Map<string, Arranged>; lift: Map<string, number>; skip: Set<string> }) {
  // Cloud tiles show their state as a coloured frame round the tile instead (Cloud3D).
  const withState = useMemo(() => layout.assets.filter((a) => statuses.has(a.assetId) && !skip.has(a.assetId)), [layout, statuses, skip]);
  const geometry = useDisposable(useMemo(() => new THREE.RingGeometry(1.0, 1.12, 56).rotateX(-Math.PI / 2), []));
  const material = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []));
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const c = new THREE.Color();
    withState.forEach((a, i) => {
      const ar = arranged.get(a.assetId);
      const r = Math.max(ar?.half[0] ?? 1, ar?.half[1] ?? 1) + 0.25;
      dummy.position.set(a.position[0], a.position[1] + (lift.get(a.assetId) ?? 0) + 0.09, a.position[2]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(r, 1, r);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, c.set(STATE_COLOURS[statuses.get(a.assetId)!.state]));
    });
    dummy.scale.setScalar(1);
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [withState, statuses, arranged, lift]);
  if (!withState.length) return null;
  return <instancedMesh key={withState.length} ref={ref} args={[geometry, material, withState.length]} renderOrder={3} />;
});

const PERSON_SCALE = 1.3;
const HI_VIS = '#d4ee1c';

/** People: torso tinted by role (hi-vis vests in production) + the rest of the figure; three draws for everyone. */
const People = memo(function People({ company, layout, material, walking, theme }: { company: Company; layout: FactoryLayout; material: THREE.Material; walking: boolean; theme: 'light' | 'dark' }) {
  const torso = useDisposable(useMemo(() => modelGeometry(PERSON_TORSO, theme), [theme]));
  const rest = useDisposable(useMemo(() => modelGeometry(PERSON_REST, theme), [theme]));
  const vest = useDisposable(useMemo(() => modelGeometry(VEST_PARTS, theme), [theme]));
  const torsoRef = useRef<THREE.InstancedMesh>(null);
  const restRef = useRef<THREE.InstancedMesh>(null);
  const vestRef = useRef<THREE.InstancedMesh>(null);
  const n = layout.people.length;
  const production = useMemo(() => new Set(layout.zones.filter((z) => z.type === 'production' || z.type === 'stores').map((z) => z.zoneId)), [layout]);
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
      dummy.scale.setScalar(PERSON_SCALE);
      dummy.updateMatrix();
      torsoRef.current?.setMatrixAt(i, dummy.matrix);
      restRef.current?.setMatrixAt(i, dummy.matrix);
      if (!production.has(p.zoneId)) {
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
      }
      vestRef.current?.setMatrixAt(i, dummy.matrix);
    });
    dummy.scale.setScalar(1);
    for (const m of [torsoRef.current, restRef.current, vestRef.current]) if (m) m.instanceMatrix.needsUpdate = true;
  };
  useLayoutEffect(() => {
    const c = new THREE.Color();
    placeAll(null);
    layout.people.forEach((p, i) => {
      const role = company.people.find((x) => x.id === p.personId)?.role;
      torsoRef.current?.setColorAt(i, c.set(production.has(p.zoneId) ? HI_VIS : role ? ROLE_GREYS[role] : '#9e9e9e'));
    });
    for (const m of [torsoRef.current, restRef.current, vestRef.current]) {
      if (!m) continue;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, company, walking, torso]);
  useFrame(() => {
    if (walking) placeAll(performance.now() / 1000);
  });
  if (!n) return null;
  return (
    <>
      <instancedMesh key={`t${n}-${theme}`} ref={torsoRef} args={[torso, material, n]} />
      <instancedMesh key={`r${n}-${theme}`} ref={restRef} args={[rest, material, n]} />
      <instancedMesh key={`v${n}-${theme}`} ref={vestRef} args={[vest, material, n]} />
    </>
  );
});

const Vans = memo(function Vans({ layout, material, theme }: { layout: FactoryLayout; material: THREE.Material; theme: 'light' | 'dark' }) {
  const geometry = useDisposable(useMemo(() => modelGeometry(VAN_PARTS, theme), [theme]));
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
  return <instancedMesh key={`${layout.suppliers.length}-${theme}`} ref={ref} args={[geometry, material, layout.suppliers.length]} />;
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
  lifeOn,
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
  lifeOn: boolean;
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
    // The part of each line that's on the cloud's face floats with the cloud, so it's kept separately.
    const face = { full: [] as Vec3[][], faded: [] as Vec3[][], hi: [] as Vec3[][] };
    for (const r of routes) {
      const live = session !== null && r.kind === 'supplier' && r.ids.includes(session);
      const vis = connectionVisibility(on(r), touches(r), selection !== null, live);
      if (vis === 'hidden') continue;
      const group = touches(r) || live ? 'hi' : vis === 'faded' ? 'faded' : 'full';
      const onCloud = cloudRoute3d(r, layout);
      if (onCloud) {
        out[group].push(onCloud.ground);
        face[group].push(onCloud.face);
      } else out[group].push(route3d(r, layout, internet));
    }
    return { ...out, face };
  }, [routes, layout, internet, layers, selection, session, zoneOf]);
  const full = useDisposable(useMemo(() => cableGeometry(groups.full, 0.14), [groups.full]));
  const faded = useDisposable(useMemo(() => cableGeometry(groups.faded, 0.14), [groups.faded]));
  const hi = useDisposable(useMemo(() => cableGeometry(groups.hi, 0.22), [groups.hi]));
  const faceFull = useDisposable(useMemo(() => barGeometry(groups.face.full, 0.1), [groups.face.full]));
  const faceFaded = useDisposable(useMemo(() => barGeometry(groups.face.faded, 0.1), [groups.face.faded]));
  const faceHi = useDisposable(useMemo(() => barGeometry(groups.face.hi, 0.16), [groups.face.hi]));
  const fullMat = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ color: colour, toneMapped: false }), [colour]));
  const fadedMat = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.15, depthWrite: false, toneMapped: false }), [colour]));
  const hiMat = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ color: hiColour, toneMapped: false }), [hiColour]));
  const invalidate = useThree((st) => st.invalidate);
  useEffect(() => invalidate(), [full, faded, hi, faceFull, faceFaded, faceHi, invalidate]);
  return (
    <>
      {full && <mesh geometry={full} material={fullMat} renderOrder={2} />}
      {faded && <mesh geometry={faded} material={fadedMat} renderOrder={2} />}
      {hi && <mesh geometry={hi} material={hiMat} renderOrder={3} />}
      <Float active={lifeOn}>
        {faceFull && <mesh geometry={faceFull} material={fullMat} renderOrder={2} />}
        {faceFaded && <mesh geometry={faceFaded} material={fadedMat} renderOrder={2} />}
        {faceHi && <mesh geometry={faceHi} material={hiMat} renderOrder={3} />}
      </Float>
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

/** Outlines for every device unit: one merged line geometry, one draw. */
const Outlines = memo(function Outlines({ units, material, theme }: { units: Map<ModelKey, UnitInstance[]>; material: THREE.Material; theme: 'light' | 'dark' }) {
  const geometry = useDisposable(
    useMemo(() => {
      const items: { geometry: THREE.BufferGeometry; position: Vec3; rotationY?: number; scale?: number }[] = [];
      const made: THREE.BufferGeometry[] = [];
      for (const [model, list] of units) {
        const mine = list;
        if (!mine.length) continue;
        const g = modelGeometry(MODELS[model], theme);
        made.push(g);
        for (const u of mine) items.push({ geometry: g, position: [u.x, u.y, u.z], rotationY: u.rotY, scale: u.scale });
      }
      const merged = placedEdges(items);
      made.forEach((g) => g.dispose());
      return merged;
    }, [units, theme]),
  );
  return <lineSegments geometry={geometry} material={material} />;
});

const VanOutlines = memo(function VanOutlines({ layout, material }: { layout: FactoryLayout; material: THREE.Material }) {
  const geometry = useDisposable(
    useMemo(() => {
      const g = modelGeometry(VAN_PARTS);
      const merged = placedEdges(layout.suppliers.map((s) => ({ geometry: g, position: s.position, rotationY: Math.PI / 2 })));
      g.dispose();
      return merged;
    }, [layout]),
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
    return layout.zones.flatMap((z, i) => {
      // The cloud's sign is a plate on the cloud itself (Cloud3D).
      if (z.kind === 'cloud') return [];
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
      const plateW = Math.min(r.w - 1, 6, Math.max(2.6, (textW / W) * 7.5));
      const plateH = (plateW * H) / textW;
      return [{ id: z.zoneId, tex, w: plateW, h: plateH, x: r.x + 0.55 + plateW / 2, y: z.elevation + 0.06, z: r.z + r.d - 0.55 - plateH / 2 }];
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
const Brackets = memo(function Brackets({ layout, ids, colour, arranged }: { layout: FactoryLayout; ids: Map<string, string>; colour: string; arranged: Map<string, Arranged> }) {
  const geometry = useDisposable(
    useMemo(() => {
      const pos: number[] = [];
      const l = 0.5;
      for (const a of layout.assets) {
        if (!ids.has(a.assetId)) continue;
        const [x, y0, z] = a.position;
        const y = y0 + 0.1;
        const ar = arranged.get(a.assetId);
        const hx = (ar?.half[0] ?? 1) + 0.35;
        const hz = (ar?.half[1] ?? 1) + 0.35;
        for (const [sx, sz] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ] as const) {
          const cx = x + sx * hx;
          const cz = z + sz * hz;
          pos.push(cx, y, cz, cx - sx * l, y, cz, cx, y, cz, cx, y, cz - sz * l);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      return g;
    }, [layout, ids, arranged]),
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
  const material = useDisposable(useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.82 }), []));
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
      <mesh geometry={body} material={material} scale={1.4} />
      <Html portal={labels as React.RefObject<HTMLElement>} position={[0, 2.5, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[30, 20]}>
        <span className="badge border-fg bg-fg text-bg">Assessor</span>
      </Html>
    </group>
  );
});

/** Risk overlay: each area tinted by risk with a pattern (hatching, dots or plain) and a written label, never colour alone. */
const RiskTint = memo(function RiskTint({ layout, risk, labels }: { layout: FactoryLayout; risk: Map<string, ZoneRisk>; labels: LabelsRef }) {
  const textures = useDisposable(
    useMemo(() => {
      const make = (level: 'high' | 'medium' | 'low') => {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const g = c.getContext('2d');
        if (g) {
          const col = level === 'high' ? STATE_COLOURS.compromised : level === 'medium' ? STATE_COLOURS.atRisk : STATE_COLOURS.fixed;
          g.fillStyle = col;
          g.globalAlpha = level === 'low' ? 0.18 : 0.22;
          g.fillRect(0, 0, 64, 64);
          g.globalAlpha = 0.75;
          if (level === 'high') {
            g.lineWidth = 9;
            g.strokeStyle = col;
            for (let k = -64; k < 128; k += 22) {
              g.beginPath();
              g.moveTo(k, 64);
              g.lineTo(k + 64, 0);
              g.stroke();
            }
          } else if (level === 'medium') {
            g.fillStyle = col;
            for (const [x, y] of [[16, 16], [48, 48], [48, 16], [16, 48]]) {
              g.beginPath();
              g.arc(x!, y!, 5, 0, Math.PI * 2);
              g.fill();
            }
          }
        }
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      };
      const all = { high: make('high'), medium: make('medium'), low: make('low') };
      return { ...all, dispose: () => Object.values(all).forEach((t) => t.dispose()) };
    }, []),
  );
  const items = useDisposable(
    useMemo(() => {
      const list = layout.zones.flatMap((z): { z: typeof z; level: 'high' | 'medium' | 'low'; geometry: THREE.PlaneGeometry | null }[] => {
        const r = risk.get(z.zoneId);
        if (!r || r.level === 'none') return [];
        if (z.kind === 'cloud') return [{ z, level: r.level as 'high' | 'medium' | 'low', geometry: null }];
        const g = new THREE.PlaneGeometry(z.rect.w - 0.3, z.rect.d - 0.3);
        const uv = g.getAttribute('uv') as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * z.rect.w) / 2.2, (uv.getY(i) * z.rect.d) / 2.2);
        return [{ z, level: r.level as 'high' | 'medium' | 'low', geometry: g }];
      });
      return { list, dispose: () => list.forEach((i) => i.geometry?.dispose()) };
    }, [layout, risk]),
  );
  return (
    <>
      {items.list.map(({ z, level, geometry }) => (
        <group key={z.zoneId}>
          {geometry && (
          <mesh geometry={geometry} position={[z.rect.x + z.rect.w / 2, z.elevation + 0.07, z.rect.z + z.rect.d / 2]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
            <meshBasicMaterial map={textures[level]} transparent depthWrite={false} toneMapped={false} />
          </mesh>
          )}
          <Html portal={labels as React.RefObject<HTMLElement>} position={[z.rect.x + z.rect.w - 1.2, z.elevation + 0.6, z.rect.z + 0.9]} center style={{ pointerEvents: 'none' }} zIndexRange={[15, 5]}>
            <span data-label={`risk:${z.zoneId}`} data-priority="2" className={`badge ${level === 'high' ? 'badge-alarm' : level === 'medium' ? 'badge-warn' : 'badge-ok bg-surface'}`}>
              <span aria-hidden="true">{RISK_TEXT[level].mark}</span>
              {RISK_TEXT[level].text}
            </span>
          </Html>
        </group>
      ))}
    </>
  );
});

/** Pauses Factory life when frames stay slow even at the Low tier (the view stays 3D). */
function pauseLife() {
  logView({ kind: 'quality', from: 'low', to: 'low, factory life paused', reason: 'frame rate stayed under 30 fps at the Low tier' });
  suspendLife();
}

/** Watches the frame rate and asks for the next tier down after a sustained slow spell (lib/client/quality.ts). */
function TierGovernor({ controls, busy, onDrop }: { controls: React.RefObject<CameraControls | null>; busy: () => boolean; onDrop: (reason: string) => void }) {
  const gov = useMemo(() => createGovernor({ minFps: 30, sustain: 5 }), []);
  useFrame((_, dt) => {
    const moving = !!controls.current?.active;
    if (gov.frame(dt, moving || fxBusyNow() || busy()) === 'drop') onDrop('frame rate under 30 fps for 5 seconds of continuous rendering');
  });
  return null;
}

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

