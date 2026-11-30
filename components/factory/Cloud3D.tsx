'use client';

/**
 * The cloud zone in 3D: one cloud pictogram (a flat silhouette, extruded a little with a small bevel, like the symbol
 * on a safety sign) standing above the back of the building and leaning back towards the camera. White with a black
 * border in light mode, light grey with a yellow border in dark mode. Each online service is a tile set into it
 * (icon and short name), the zone's sign plate sits on its front edge, and a "home & mobile" tile hangs beside it
 * when the company has remote or mobile devices. Geometry and placement come from lib/factory/cloud.ts, which the
 * 2D plan uses too. The lines on its face are drawn by the cable routes (in a group that floats with it).
 */
import * as THREE from 'three';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { memo, useEffect, useMemo } from 'react';
import type { AssetStatus } from '@/lib/engine/progress';
import { outlineOf, type CloudDesign, type CloudTile, type Pt2, type ServiceIcon } from '@/lib/factory/cloud';
import { CLOUD_BEVEL, CLOUD_DEPTH } from '@/lib/factory/cloud';
import { CLOUD_COLOURS, STATE_COLOURS, type CloudColours, type FactoryPalette } from './palette';
import { pageFont, useFontReady } from './canvasText';

function useDisposable<T extends { dispose(): void } | null>(value: T): T {
  useEffect(() => () => value?.dispose(), [value]);
  return value;
}

function shapeOf(points: Pt2[]): THREE.Shape {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}

/** A rectangular frame (outer box minus inner box) centred at the origin, as a flat geometry. */
function frameGeometry(w: number, h: number, t: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -h / 2).lineTo(w / 2, -h / 2).lineTo(w / 2, h / 2).lineTo(-w / 2, h / 2).closePath();
  const hole = new THREE.Path();
  hole.moveTo(-w / 2 + t, -h / 2 + t).lineTo(-w / 2 + t, h / 2 - t).lineTo(w / 2 - t, h / 2 - t).lineTo(w / 2 - t, -h / 2 + t).closePath();
  s.holes.push(hole);
  return new THREE.ShapeGeometry(s);
}

/** Simple line icons drawn on canvas (no downloaded icon fonts or images), in a box of side `s` at (x, y). */
export function drawIcon(g: CanvasRenderingContext2D, icon: ServiceIcon | 'home', x: number, y: number, s: number, ink: string): void {
  g.save();
  g.strokeStyle = ink;
  g.lineWidth = Math.max(3, s * 0.1);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const laptop = (lx: number, ly: number, ls: number) => {
    g.strokeRect(lx + ls * 0.15, ly + ls * 0.2, ls * 0.7, ls * 0.45);
    g.beginPath();
    g.moveTo(lx + ls * 0.02, ly + ls * 0.8);
    g.lineTo(lx + ls * 0.98, ly + ls * 0.8);
    g.stroke();
  };
  g.beginPath();
  if (icon === 'mail') {
    g.strokeRect(x + s * 0.08, y + s * 0.22, s * 0.84, s * 0.56);
    g.moveTo(x + s * 0.08, y + s * 0.24);
    g.lineTo(x + s * 0.5, y + s * 0.55);
    g.lineTo(x + s * 0.92, y + s * 0.24);
    g.stroke();
  } else if (icon === 'database') {
    const cx = x + s / 2;
    const rx = s * 0.36;
    const ry = s * 0.1;
    g.ellipse(cx, y + s * 0.2, rx, ry, 0, 0, Math.PI * 2);
    g.moveTo(cx - rx, y + s * 0.2);
    g.lineTo(cx - rx, y + s * 0.8);
    g.moveTo(cx + rx, y + s * 0.2);
    g.lineTo(cx + rx, y + s * 0.8);
    g.stroke();
    for (const yy of [0.5, 0.8]) {
      g.beginPath();
      g.ellipse(cx, y + s * yy, rx, ry, 0, 0, Math.PI);
      g.stroke();
    }
  } else if (icon === 'web') {
    const cx = x + s / 2;
    const cy = y + s / 2;
    const r = s * 0.4;
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.moveTo(cx - r, cy);
    g.lineTo(cx + r, cy);
    g.stroke();
    g.beginPath();
    g.ellipse(cx, cy, r * 0.45, r, 0, 0, Math.PI * 2);
    g.stroke();
  } else if (icon === 'device') {
    laptop(x, y, s);
  } else if (icon === 'home') {
    g.moveTo(x + s * 0.06, y + s * 0.46);
    g.lineTo(x + s * 0.5, y + s * 0.06);
    g.lineTo(x + s * 0.94, y + s * 0.46);
    g.moveTo(x + s * 0.16, y + s * 0.37);
    g.lineTo(x + s * 0.16, y + s * 0.94);
    g.lineTo(x + s * 0.84, y + s * 0.94);
    g.lineTo(x + s * 0.84, y + s * 0.37);
    g.stroke();
    laptop(x + s * 0.27, y + s * 0.42, s * 0.46);
  } else {
    // A small cloud: three arcs on a flat base.
    g.moveTo(x + s * 0.2, y + s * 0.72);
    g.arc(x + s * 0.28, y + s * 0.56, s * 0.16, Math.PI * 0.6, Math.PI * 1.6);
    g.arc(x + s * 0.52, y + s * 0.42, s * 0.22, Math.PI * 1.15, Math.PI * 1.95);
    g.arc(x + s * 0.74, y + s * 0.58, s * 0.15, Math.PI * 1.5, Math.PI * 0.5);
    g.closePath();
    g.stroke();
  }
  g.restore();
}

/** Wraps text on a canvas into at most two lines that fit, shrinking the font first and cutting the last line short. */
function canvasLines(g: CanvasRenderingContext2D, text: string, family: string, maxW: number, start: number, min: number): { lines: string[]; size: number } {
  for (let size = start; ; size -= 2) {
    g.font = `700 ${size}px ${family}`;
    const words = text.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (g.measureText(next).width <= maxW || !cur) cur = next;
      else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    if ((lines.length <= 2 && lines.every((l) => g.measureText(l).width <= maxW)) || size <= min) {
      const out = lines.slice(0, 2);
      if (lines.length > 2) out[1] = `${out[1]} ${lines.slice(2).join(' ')}`;
      return {
        lines: out.map((l) => {
          let s = l;
          while (s.length > 2 && g.measureText(s).width > maxW) s = `${s.slice(0, -2).trimEnd()}…`;
          return s;
        }),
        size,
      };
    }
  }
}

function tileTexture(t: { label: string; icon: ServiceIcon | 'home'; w: number; h: number }, c: CloudColours, family: string): THREE.CanvasTexture {
  const W = 512;
  const H = Math.round((W * t.h) / t.w);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = c.tileBg;
    g.fillRect(0, 0, W, H);
    const icon = H * 0.36;
    drawIcon(g, t.icon, W / 2 - icon / 2, H * 0.1, icon, c.tileInk);
    g.fillStyle = c.tileInk;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const { lines, size } = canvasLines(g, t.label, family, W - 40, Math.round(H * 0.19), Math.round(H * 0.12));
    g.font = `700 ${size}px ${family}`;
    const top = H * 0.6;
    lines.forEach((l, i) => g.fillText(l, W / 2, top + (lines.length === 1 ? size * 0.55 : i * size * 1.1 + size * 0.1)));
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** The sign plate: the area number in a block, then the name, in the floor signs' style. */
function signTexture(text: string, w: number, h: number, plate: FactoryPalette['plate'], family: string): THREE.CanvasTexture {
  const H = 160;
  const W = Math.round((H * w) / h);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d') as (CanvasRenderingContext2D & { fontStretch?: string }) | null;
  if (g) {
    const [code, ...rest] = text.split(' ');
    const name = rest.join(' ');
    g.fillStyle = plate.bg;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = plate.border;
    g.lineWidth = 10;
    g.strokeRect(5, 5, W - 10, H - 10);
    g.fillStyle = plate.fg;
    g.fillRect(0, 0, 150, H);
    if ('fontStretch' in g) g.fontStretch = 'condensed';
    g.textBaseline = 'middle';
    g.font = `700 92px ${family}`;
    g.fillStyle = plate.bg;
    g.fillText(code ?? '', 20, H / 2 + 6);
    g.fillStyle = plate.fg;
    let size = 92;
    g.font = `700 ${size}px ${family}`;
    while (g.measureText(name).width > W - 200 && size > 36) {
      size -= 4;
      g.font = `700 ${size}px ${family}`;
    }
    g.fillText(name, 175, H / 2 + 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

type Props = {
  design: CloudDesign;
  theme: 'light' | 'dark';
  palette: FactoryPalette;
  statuses: Map<string, AssetStatus>;
  showSign: boolean;
  showTiles: boolean;
  /** Selected or hovered: the zone (thicker border) and the tile (frame). */
  zoneActive: boolean;
  activeTiles: Set<string>;
  pickZone: (e: ThreeEvent<MouseEvent>) => void;
  pickTile: (assetId: string) => (e: ThreeEvent<MouseEvent>) => void;
  hoverOn: (id: string) => (e: ThreeEvent<PointerEvent>) => void;
  hoverOff: () => void;
};

export const Cloud3D = memo(function Cloud3D({ design, theme, palette, statuses, showSign, showTiles, zoneActive, activeTiles, pickZone, pickTile, hoverOn, hoverOff }: Props) {
  const { shape, place: scene } = design.scene;
  const colours = CLOUD_COLOURS[theme];
  const invalidate = useThree((st) => st.invalidate);
  const fontReady = useFontReady();

  const body = useDisposable(
    useMemo(
      () =>
        new THREE.ExtrudeGeometry(shapeOf(shape.outline), {
          depth: CLOUD_DEPTH,
          bevelEnabled: true,
          bevelThickness: CLOUD_BEVEL,
          bevelSize: CLOUD_BEVEL,
          bevelSegments: 2,
          curveSegments: 1,
        }),
      [shape],
    ),
  );
  const rimOutline = useMemo(() => outlineOf(shape, 0.24), [shape]);
  const rimWide = useMemo(() => outlineOf(shape, 0.42), [shape]);
  const rim = useDisposable(useMemo(() => new THREE.ExtrudeGeometry(shapeOf(zoneActive ? rimWide : rimOutline), { depth: CLOUD_DEPTH * 0.6, bevelEnabled: false }), [zoneActive, rimOutline, rimWide]));
  const bodyMat = useDisposable(
    useMemo(() => new THREE.MeshStandardMaterial({ color: colours.body, emissive: colours.body, emissiveIntensity: theme === 'dark' ? 0.25 : 0.45, roughness: 0.9, metalness: 0 }), [colours.body, theme]),
  );
  const rimMat = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ color: colours.rim, toneMapped: false }), [colours.rim]));
  const borderMat = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ color: colours.tileBorder, toneMapped: false }), [colours.tileBorder]));
  const selectMat = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ color: palette.select, toneMapped: false }), [palette.select]));
  const hitMat = useDisposable(useMemo(() => new THREE.MeshBasicMaterial({ visible: false }), []));

  const textures = useMemo(() => {
    if (!fontReady || typeof document === 'undefined') return null;
    const family = pageFont();
    const tiles = new Map<string, THREE.CanvasTexture>(shape.tiles.map((t) => [t.assetId, tileTexture(t, colours, family)]));
    const home = shape.home ? tileTexture({ label: shape.home.label, icon: 'home', w: shape.home.w, h: shape.home.h }, colours, family) : null;
    const sign = signTexture(shape.sign.text, shape.sign.w, shape.sign.h, palette.plate, family);
    return { tiles, home, sign, dispose: () => [...tiles.values(), home, sign].forEach((t) => t?.dispose()) };
  }, [fontReady, shape, colours, palette.plate]);
  useEffect(() => {
    invalidate();
    return () => textures?.dispose();
  }, [textures, invalidate]);

  const frames = useDisposable(
    useMemo(() => {
      const map = new Map<string, { status: THREE.ShapeGeometry; select: THREE.ShapeGeometry }>();
      for (const t of shape.tiles) map.set(t.assetId, { status: frameGeometry(t.w + 0.3, t.h + 0.3, 0.16), select: frameGeometry(t.w + 0.62, t.h + 0.62, 0.12) });
      return { map, dispose: () => map.forEach((f) => (f.status.dispose(), f.select.dispose())) };
    }, [shape]),
  );
  const statusMats = useDisposable(
    useMemo(() => {
      const m = { compromised: new THREE.MeshBasicMaterial({ color: STATE_COLOURS.compromised, toneMapped: false }), atRisk: new THREE.MeshBasicMaterial({ color: STATE_COLOURS.atRisk, toneMapped: false }), fixed: new THREE.MeshBasicMaterial({ color: STATE_COLOURS.fixed, toneMapped: false }) };
      return { m, dispose: () => Object.values(m).forEach((x) => x.dispose()) };
    }, []),
  );

  const f = scene.face;
  const tile = (t: CloudTile) => {
    const st = statuses.get(t.assetId);
    const cy = t.y + t.h / 2;
    return (
      <group key={t.assetId} position={[t.x, cy, 0]}>
        <mesh position={[0, 0, f + 0.05]} material={borderMat}>
          <boxGeometry args={[t.w, t.h, 0.1]} />
        </mesh>
        <mesh position={[0, 0, f + 0.14]} renderOrder={2}>
          <planeGeometry args={[t.w - 0.14, t.h - 0.14]} />
          {/* A new material once the texture exists (three.js compiles a map-less material without map support) */}
          {textures ? <meshBasicMaterial key="map" map={textures.tiles.get(t.assetId) ?? null} toneMapped={false} /> : <meshBasicMaterial key="plain" color={colours.tileBg} />}
        </mesh>
        {st && <mesh geometry={frames.map.get(t.assetId)!.status} position={[0, 0, f + 0.03]} material={statusMats.m[st.state]} />}
        {activeTiles.has(t.assetId) && <mesh geometry={frames.map.get(t.assetId)!.select} position={[0, 0, f + 0.03]} material={selectMat} />}
        <mesh position={[0, 0, f + 0.15]} material={hitMat} onClick={pickTile(t.assetId)} onPointerOver={hoverOn(t.assetId)} onPointerOut={hoverOff}>
          <boxGeometry args={[t.w + 0.2, t.h + 0.2, 0.5]} />
        </mesh>
      </group>
    );
  };

  const home = shape.home;
  return (
    <group position={[scene.cx, scene.y0, scene.z0]} rotation={[-scene.tilt, 0, 0]}>
      {/* Body and its border (a slightly bigger silhouette just behind it) */}
      <mesh geometry={body} material={bodyMat} onClick={pickZone} onPointerOver={hoverOn(`zone:${design.zoneId}`)} onPointerOut={hoverOff} />
      <mesh geometry={rim} material={rimMat} position={[0, 0, -0.02]} />

      {showTiles && shape.tiles.map(tile)}

      {showTiles && home && (
        <group>
          <mesh position={[(home.link[0][0] + home.link[1][0]) / 2, (home.link[0][1] + home.link[1][1]) / 2, f - 0.1]} material={rimMat}>
            <boxGeometry args={[Math.abs(home.link[1][0] - home.link[0][0]) + 0.12, Math.abs(home.link[1][1] - home.link[0][1]) + 0.12, 0.12]} />
          </mesh>
          <group position={[home.x, home.y + home.h / 2, 0]}>
            <mesh position={[0, 0, f - 0.1]} material={borderMat}>
              <boxGeometry args={[home.w, home.h, 0.12]} />
            </mesh>
            <mesh position={[0, 0, f]} renderOrder={2}>
              <planeGeometry args={[home.w - 0.14, home.h - 0.14]} />
              {textures?.home ? <meshBasicMaterial key="map" map={textures.home} toneMapped={false} /> : <meshBasicMaterial key="plain" color={colours.tileBg} />}
            </mesh>
          </group>
        </group>
      )}

      {showSign && textures && (
        <mesh position={[shape.sign.x, shape.sign.y, f + 0.08]} renderOrder={3}>
          <planeGeometry args={[shape.sign.w, shape.sign.h]} />
          <meshBasicMaterial map={textures.sign} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
});
