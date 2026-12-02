'use client';

/**
 * Draws the effects engine's scene inside the 3D factory (lib/fx/engine.ts → sceneAt). Loaded with the 3D view.
 *
 * Moving parts (packets, pulses, shields, beams, rings) are updated in place every frame through refs; labels are
 * React state that changes only when an effect starts, ends or changes stage. Frames are requested only while an
 * effect is playing, or while something persistent turns (a beacon, a live remote line) and motion is allowed.
 * Colour is status only: red compromised, orange warning, green protected; everything else is ink grey.
 * Beacons turn at 0.7 revolutions a second (well under 3 flashes a second, WCAG 2.3.1); glints flash twice.
 */
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Camera, Database, FileText, KeyRound, Lock, LockOpen, Mail, MessageSquare, Phone, PoundSterling, QrCode, Smartphone, TriangleAlert, Usb, UserRound } from 'lucide-react';
import type { FactoryLayout, Vec3 } from '@/lib/factory/layout';
import { CONTROL_TEXT, cueNodes, sceneAt, type FixVerdict, type FxNode, type PacketKind, type Scene, type Scheduled, type Walker } from '@/lib/fx/engine';
import type { ControlKey } from '@/lib/schema/common';
import { useLabelsPortal } from '@/components/factory/labelsContext';
import { linkGeometry } from '@/components/factory/geometry';
import { flowMaterial, tickFlow } from '@/components/factory/flowMaterial';
import { STATE_COLOURS, type FactoryPalette } from '@/components/factory/palette';

const RED = STATE_COLOURS.compromised;
const AMBER = STATE_COLOURS.atRisk;
const GREEN = STATE_COLOURS.fixed;
const now = () => performance.now() / 1000;
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

type Tone = 'alarm' | 'warn' | 'ok' | 'norm';
type Badge = { text: string; tone: Tone; icon?: 'lock' | 'unlock' };
type Ui = {
  packets: { key: string; packet: PacketKind; danger: boolean }[];
  pulses: string[];
  shields: string[];
  glints: { key: string; pos: Vec3 }[];
  rings: { key: string; pos: Vec3 }[];
  isolates: { key: string; pos: Vec3 }[];
  beacons: { key: string; pos: Vec3 }[];
  badges: { key: string; pos: Vec3; items: Badge[] }[];
  lines: { key: string; from: Vec3; to: Vec3; state: 'open' | 'supervised' | 'closed' }[];
  controls: { key: string; control: ControlKey; verdict: FixVerdict; pos: Vec3; top: Vec3 }[];
  spotlights: { key: string; style: 'sweep' | 'brackets' }[];
  radars: { key: string; pos: Vec3 }[];
  mfas: { key: string; pos: Vec3; stage: 'asking' | 'ok' | 'fail'; lift: number }[];
  walkers: { key: string; who: Walker }[];
};
const EMPTY: Ui = { packets: [], pulses: [], shields: [], glints: [], rings: [], isolates: [], beacons: [], badges: [], lines: [], controls: [], spotlights: [], radars: [], mfas: [], walkers: [] };

function useDisposable<T extends { dispose(): void } | null>(value: T): T {
  useEffect(() => () => value?.dispose(), [value]);
  return value;
}

/** Ground point under a node: the asset's base, else straight down to the floor (or cloud deck). */
function groundOf(layout: FactoryLayout, n: FxNode): Vec3 {
  const a = n.assetId ? layout.assets.find((x) => x.assetId === n.assetId) : undefined;
  if (a) return a.position;
  return [n.pos[0], n.pos[1] > 8 ? 9 : 0, n.pos[2]];
}

const MACHINE_BADGE = {
  erratic: { text: 'Erratic', tone: 'warn' },
  stopping: { text: 'Stopping safely', tone: 'norm' },
  stopped: { text: 'Stopped', tone: 'norm' },
} as const;

function deriveUi(sc: Scene, layout: FactoryLayout, nodeByKey: Map<string, FxNode>): Ui {
  const badges = new Map<string, Badge[]>();
  const add = (key: string, b: Badge) => {
    const l = badges.get(key) ?? [];
    if (l.length < 2 && !l.some((x) => x.text === b.text)) l.push(b);
    badges.set(key, l);
  };
  sc.locks.forEach((p, k) => p >= 1 && add(k, { text: 'Locked', tone: 'alarm', icon: 'lock' }));
  sc.isolated.forEach((p, k) => p >= 0.5 && add(k, { text: 'Isolated', tone: 'norm' }));
  sc.red.forEach((k) => !sc.locks.has(k) && !(sc.isolated.get(k)! >= 0.5) && add(k, { text: sc.redLabel.get(k) ?? 'Infected', tone: 'alarm' }));
  sc.machines.forEach((m, k) => m.mode !== 'running' && add(k, MACHINE_BADGE[m.mode]));
  sc.beacons.forEach((k) => add(k, { text: 'Warning', tone: 'warn' }));
  sc.padlocks.forEach((v, k) => v.p >= 0.4 && add(k, v.open ? { text: 'Access open', tone: 'alarm', icon: 'unlock' } : { text: 'Secured', tone: 'ok', icon: 'lock' }));
  const pos = (k: string): Vec3 | null => nodeByKey.get(k)?.pos ?? null;
  const ground = (k: string): Vec3 | null => {
    const n = nodeByKey.get(k);
    return n ? groundOf(layout, n) : null;
  };
  return {
    packets: sc.packets.map((p) => ({ key: p.key, packet: p.packet, danger: p.danger })),
    pulses: sc.pulses.map((p) => p.key),
    shields: sc.shields.map((s) => s.key),
    glints: sc.glints.map((g) => ({ key: g.key, pos: g.pos })),
    rings: [...sc.red].filter((k) => !(sc.isolated.get(k)! >= 0.5)).flatMap((k) => (ground(k) ? [{ key: k, pos: ground(k)! }] : [])),
    isolates: [...sc.isolated.keys()].flatMap((k) => (ground(k) ? [{ key: k, pos: ground(k)! }] : [])),
    beacons: [...sc.beacons].flatMap((k) => (pos(k) ? [{ key: k, pos: pos(k)! }] : [])),
    badges: [...badges].flatMap(([k, items]) => (pos(k) ? [{ key: k, pos: pos(k)!, items }] : [])),
    lines: sc.lines.map((l) => ({ key: l.key, from: l.from, to: l.to, state: l.state })),
    controls: sc.controls.map((c) => ({ key: c.key, control: c.control, verdict: c.verdict, pos: groundOf(layout, c.node), top: c.node.pos })),
    spotlights: sc.spotlights.map((s) => ({ key: s.key, style: s.style })),
    radars: sc.radars.map((r) => ({ key: r.key, pos: [r.pos[0], Math.max(0, r.pos[1] - 1.2), r.pos[2]] as Vec3 })),
    // Neighbouring prompts sit at alternating heights so they don't overlap.
    mfas: sc.mfas.map((m, i) => ({ key: m.key, pos: m.node.pos, stage: m.p < 0.55 ? 'asking' : m.ok ? 'ok' : 'fail', lift: (i % 2) * 0.9 })),
    walkers: sc.walkers.map((w) => ({ key: w.key, who: w.who })),
  };
}

export const FxLayer = memo(function FxLayer({
  scheduled,
  layout,
  palette,
  reducedMotion,
  scale = 1,
  clock,
  clockTick,
}: {
  scheduled: Scheduled[];
  layout: FactoryLayout;
  palette: FactoryPalette;
  reducedMotion: boolean;
  /** Trainer mode draws effects bigger for the room. */
  scale?: number;
  /** Replay: the time to draw (seconds on the cues' own timeline) instead of the real clock. */
  clock?: () => number;
  /** Changes whenever the replay clock moves while paused (scrubbing), so a frame is drawn. */
  clockTick?: number;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const portal = useLabelsPortal();
  const [ui, setUi] = useState<Ui>(EMPTY);
  const sig = useRef('');
  const refs = useRef(new Map<string, THREE.Object3D>());
  const reg = (key: string) => (o: THREE.Object3D | null) => {
    if (o) refs.current.set(key, o);
    else refs.current.delete(key);
  };
  const nodeByKey = useMemo(() => {
    const m = new Map<string, FxNode>();
    for (const c of scheduled) {
      const ns: FxNode[] = c.kind === 'spotlight' ? [...c.candidates, ...c.picks] : cueNodes(c);
      ns.forEach((n) => m.set(n.key, n));
    }
    return m;
  }, [scheduled]);
  const spot = useRef(new Map<string, THREE.Vector3>());

  useEffect(() => invalidate(), [scheduled, invalidate, clockTick]);

  useFrame((_, dt) => {
    const t = clock ? clock() : now();
    const sc = sceneAt(scheduled, t);
    const next = deriveUi(sc, layout, nodeByKey);
    const s = JSON.stringify(next);
    if (s !== sig.current) {
      sig.current = s;
      setUi(next);
    }
    const R = refs.current;
    for (const p of sc.packets) {
      const o = R.get(`pk:${p.key}`);
      if (o) {
        o.position.set(...p.pos);
        o.scale.setScalar(scale * (0.6 + 0.4 * p.alpha));
      }
    }
    for (const p of sc.pulses) R.get(`pu:${p.key}`)?.position.set(...p.pos);
    for (const sh of sc.shields) {
      const o = R.get(`sh:${sh.key}`);
      if (!o) continue;
      o.position.set(...sh.pos);
      o.rotation.set(0, Math.atan2(sh.dir[0], sh.dir[1]), 0);
      o.scale.setScalar(scale * ease(clamp01(sh.p * 3)) * (sh.p > 0.85 ? (1 - sh.p) / 0.15 : 1) + 0.001);
    }
    for (const g of sc.glints) {
      const o = R.get(`gl:${g.key}`);
      if (o) {
        const k = g.p >= 1 ? 0 : Math.pow(Math.sin(g.p * Math.PI * 2), 2);
        o.scale.setScalar(0.001 + k * 1.2 * scale);
        o.rotation.y = g.p * 2;
      }
    }
    sc.isolated.forEach((p, k) => {
      const o = R.get(`is:${k}`);
      if (o) o.scale.setScalar(0.35 + 0.65 * ease(clamp01(p * 1.6)));
    });
    for (const b of sc.beacons) {
      const o = R.get(`bc:${b}`);
      if (o && !reducedMotion) o.rotation.y = t * Math.PI * 2 * 0.7;
    }
    for (const l of sc.lines) {
      const o = R.get(`ln:${l.key}`) as THREE.LineSegments | undefined;
      if (!o) continue;
      const count = (o.geometry.getAttribute('position')?.count ?? 0) as number;
      const frac = l.state === 'closed' ? 1 - ease(l.p) : ease(clamp01(l.p * 1.4));
      o.geometry.setDrawRange(0, Math.max(0, Math.floor((count * frac) / 2) * 2));
      if (l.state === 'open' && !reducedMotion) tickFlow(o.material as THREE.ShaderMaterial, t * 1.4);
    }
    for (const c of sc.controls) {
      const o = R.get(`ct:${c.key}`);
      if (o) animateControl(o, c.control, c.verdict, c.p);
    }
    for (const sp of sc.spotlights) {
      const o = R.get(`sp:${sp.key}`);
      if (!o) continue;
      const target = new THREE.Vector3(sp.pos[0], 0, sp.pos[2]);
      const cur = spot.current.get(sp.key) ?? target.clone();
      cur.lerp(target, reducedMotion ? 1 : Math.min(1, dt * 9));
      spot.current.set(sp.key, cur);
      const a = layout.assets.find((x) => Math.abs(x.position[0] - sp.pos[0]) < 0.01 && Math.abs(x.position[2] - sp.pos[2]) < 0.01);
      o.position.set(cur.x, a ? a.position[1] : sp.pos[1] > 8 ? 9 : 0, cur.z);
      if (sp.style === 'brackets') o.rotation.y = sp.p < 0.7 ? sp.p * 6 : 0;
    }
    for (const w of sc.walkers) {
      const o = R.get(`wk:${w.key}`);
      if (!o) continue;
      o.position.set(...w.pos);
      o.rotation.y = w.heading;
      // A small step bob while walking (none with reduced motion).
      const body = o.children[0];
      if (body) body.position.y = !reducedMotion && w.p < 1 ? Math.abs(Math.sin(w.p * 40)) * 0.06 : 0;
    }
    for (const r of sc.radars) {
      const o = R.get(`rd:${r.key}`);
      if (o) o.rotation.y = -r.p * Math.PI * 4;
    }
    if (sc.active || (sc.looping && !reducedMotion)) invalidate();
  });

  const P = palette;
  return (
    <group>
      {ui.packets.map((p) => (
        <group key={p.key} ref={reg(`pk:${p.key}`)}>
          <mesh rotation={[-0.6, 0, 0]}>
            <boxGeometry args={[0.6, 0.4, 0.08]} />
            <meshBasicMaterial color={p.danger ? RED : P.select} toneMapped={false} />
          </mesh>
          <Html portal={portal} center position={[0, 0.65, 0]} style={{ pointerEvents: 'none' }} zIndexRange={[40, 30]}>
            <PacketGlyph packet={p.packet} danger={p.danger} big={scale > 1} />
          </Html>
        </group>
      ))}
      {ui.walkers.map((w) => (
        <group key={w.key} ref={reg(`wk:${w.key}`)} scale={1.3 * scale}>
          <group>
            <WalkerFigure who={w.who} />
          </group>
          <Html portal={portal} center position={[0, 2.4, 0]} style={{ pointerEvents: 'none' }} zIndexRange={[40, 30]}>
            <span className={`badge ${w.who === 'staff' ? 'badge-norm bg-surface' : 'badge-warn'} whitespace-nowrap`}>
              <span aria-hidden="true">{w.who === 'staff' ? '■' : '◆'}</span>
              {WALKER_WORD[w.who]}
            </span>
          </Html>
        </group>
      ))}
      {ui.pulses.map((k) => (
        <mesh key={k} ref={reg(`pu:${k}`)} scale={scale}>
          <sphereGeometry args={[0.3, 16, 12]} />
          <meshBasicMaterial color={RED} toneMapped={false} />
        </mesh>
      ))}
      {ui.shields.map((k) => (
        <group key={k} ref={reg(`sh:${k}`)}>
          <mesh>
            <circleGeometry args={[1.1, 6]} />
            <meshBasicMaterial color={GREEN} transparent opacity={0.35} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
          </mesh>
          <lineLoop>
            <edgesGeometry args={[new THREE.CircleGeometry(1.1, 6)]} />
            <lineBasicMaterial color={GREEN} />
          </lineLoop>
        </group>
      ))}
      {ui.glints.map((g) => (
        <group key={g.key} position={g.pos}>
          {/* The thing itself (a USB stick) stays where it was found. */}
          <mesh position={[0, 0.04, 0]}>
            <boxGeometry args={[0.32, 0.06, 0.12]} />
            <meshBasicMaterial color={P.select} />
          </mesh>
          <group ref={reg(`gl:${g.key}`)} position={[0, 0.35, 0]}>
            <mesh>
              <planeGeometry args={[0.9, 0.07]} />
              <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <planeGeometry args={[0.9, 0.07]} />
              <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
          </group>
        </group>
      ))}
      {ui.rings.map((r) => (
        <mesh key={r.key} position={[r.pos[0], r.pos[1] + 0.09, r.pos[2]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
          <ringGeometry args={[1.25, 1.48, 40]} />
          <meshBasicMaterial color={RED} transparent opacity={0.9} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      {ui.isolates.map((r) => (
        <group key={r.key} ref={reg(`is:${r.key}`)} position={[r.pos[0], r.pos[1] + 0.1, r.pos[2]]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
            <ringGeometry args={[1.55, 1.72, 48]} />
            <meshBasicMaterial color={P.select} depthWrite={false} />
          </mesh>
          <mesh position={[0, 1.1, 0]}>
            <cylinderGeometry args={[1.64, 1.64, 2.2, 32, 1, true]} />
            <meshBasicMaterial color={P.select} transparent opacity={0.08} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
        </group>
      ))}
      {ui.beacons.map((b) => (
        <group key={b.key} position={[b.pos[0], b.pos[1] + 0.25, b.pos[2]]} scale={scale}>
          <mesh position={[0, 0.04, 0]}>
            <cylinderGeometry args={[0.13, 0.15, 0.08, 12]} />
            <meshBasicMaterial color={P.select} />
          </mesh>
          <mesh position={[0, 0.17, 0]}>
            <cylinderGeometry args={[0.1, 0.11, 0.2, 12]} />
            <meshBasicMaterial color={AMBER} toneMapped={false} />
          </mesh>
          <group ref={reg(`bc:${b.key}`)} position={[0, 0.17, 0]}>
            <mesh position={[0.5, 0, 0]}>
              <planeGeometry args={[0.9, 0.14]} />
              <meshBasicMaterial color={AMBER} transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
            </mesh>
          </group>
        </group>
      ))}
      {ui.lines.map((l) => (
        <RemoteLine key={l.key} from={l.from} to={l.to} state={l.state} register={reg(`ln:${l.key}`)} />
      ))}
      {ui.controls.map((c) => (
        <group key={c.key} ref={reg(`ct:${c.key}`)} position={c.pos}>
          <ControlParts control={c.control} verdict={c.verdict} />
        </group>
      ))}
      {ui.spotlights.map((s) => (
        <group key={s.key} ref={reg(`sp:${s.key}`)}>
          {s.style === 'sweep' ? (
            <>
              <mesh position={[0, 3.2, 0]}>
                <cylinderGeometry args={[0.12, 1.5, 6.4, 24, 1, true]} />
                <meshBasicMaterial color={P.select} transparent opacity={0.12} side={THREE.DoubleSide} depthWrite={false} />
              </mesh>
              <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[1.5, 32]} />
                <meshBasicMaterial color={P.select} transparent opacity={0.18} depthWrite={false} />
              </mesh>
            </>
          ) : (
            <lineSegments position={[0, 0.12, 0]}>
              <edgesGeometry args={[new THREE.BoxGeometry(2.9, 0.01, 2.9)]} />
              <lineBasicMaterial color={P.select} />
            </lineSegments>
          )}
        </group>
      ))}
      {ui.radars.map((r) => (
        <group key={r.key} position={[r.pos[0], r.pos[1] + 0.12, r.pos[2]]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[2.9, 3.0, 64]} />
            <meshBasicMaterial color={P.select} transparent opacity={0.6} depthWrite={false} />
          </mesh>
          <group ref={reg(`rd:${r.key}`)}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[2.95, 24, 0, 0.7]} />
              <meshBasicMaterial color={P.select} transparent opacity={0.22} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Labels: the text version of every state, always with a word and a shape, never colour alone */}
      {ui.badges.map((b) => (
        <BadgeLabel key={b.key} portal={portal} x={b.pos[0]} y={b.pos[1] + 1.05} z={b.pos[2]} items={JSON.stringify(b.items)} big={scale > 1} />
      ))}
      {ui.controls.map((c) => (
        <Html key={c.key} portal={portal} center position={[c.top[0], c.top[1] + 1.1, c.top[2]]} style={{ pointerEvents: 'none' }} zIndexRange={[45, 35]}>
          <ControlCard control={c.control} verdict={c.verdict} big={scale > 1} />
        </Html>
      ))}
      {ui.mfas.map((m) => (
        <Html key={m.key} portal={portal} center position={[m.pos[0], m.pos[1] + 1.4 + m.lift, m.pos[2]]} style={{ pointerEvents: 'none' }} zIndexRange={[45, 35]}>
          <span className={`fx-pop flex items-center gap-1.5 whitespace-nowrap border bg-surface px-2 py-1 text-xs font-semibold text-fg ${m.stage === 'fail' ? 'border-bad' : m.stage === 'ok' ? 'border-ok' : 'border-fg'}`}>
            <KeyRound aria-hidden="true" className="h-3.5 w-3.5" />
            {m.stage === 'asking' ? 'Sign-in…' : m.stage === 'ok' ? <span className="text-ok-strong">✓ MFA prompt shown</span> : <span className="text-bad">▲ No MFA prompt</span>}
          </span>
        </Html>
      ))}
    </group>
  );
});

/** One state label over a node. Memoised on plain values: labels that didn't change don't re-render. */
const BadgeLabel = memo(function BadgeLabel({ portal, x, y, z, items, big }: { portal: React.RefObject<HTMLElement>; x: number; y: number; z: number; items: string; big: boolean }) {
  const list = JSON.parse(items) as Badge[];
  return (
    <Html portal={portal} center position={[x, y, z]} style={{ pointerEvents: 'none' }} zIndexRange={[35, 25]}>
      <span className={`flex flex-col items-center gap-0.5 ${big ? 'text-sm' : ''}`}>
        {list.map((it) => (
          <span key={it.text} className={`badge fx-pop whitespace-nowrap ${TONE[it.tone]}`}>
            {it.icon === 'lock' ? <Lock aria-hidden="true" className="h-3 w-3" /> : it.icon === 'unlock' ? <LockOpen aria-hidden="true" className="h-3 w-3" /> : <span aria-hidden="true">{MARK[it.tone]}</span>}
            {it.text}
          </span>
        ))}
      </span>
    </Html>
  );
});

const TONE: Record<Tone, string> = { alarm: 'badge-alarm', warn: 'badge-warn', ok: 'badge-ok bg-surface', norm: 'badge-norm bg-surface' };
const MARK: Record<Tone, string> = { alarm: '▲', warn: '◆', ok: '✓', norm: '■' };

const GLYPH: Record<PacketKind, typeof Mail> = { email: Mail, chat: MessageSquare, data: Database, money: PoundSterling, file: FileText, alert: TriangleAlert, login: KeyRound, usb: Usb, sms: Smartphone, call: Phone, photo: Camera, qr: QrCode };
const PACKET_WORD: Record<PacketKind, string> = { email: 'Email', chat: 'Chat', data: 'Data', money: 'Payment', file: 'File', alert: 'Warning', login: 'Sign-in', usb: 'USB', sms: 'Text', call: 'Call', photo: 'Photo', qr: 'QR code' };
const WALKER_WORD: Record<Walker, string> = { visitor: 'Unknown visitor', staff: 'Staff', thief: 'Thief' };

/** A simple figure (shapes only): grey for staff, dark with a cap for a visitor or a thief. */
function WalkerFigure({ who }: { who: Walker }) {
  const body = who === 'staff' ? '#8a8a8a' : '#2b2b2b';
  return (
    <>
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[0.32, 0.9, 0.22]} />
        <meshStandardMaterial color="#3a3a3a" />
      </mesh>
      <mesh position={[0, 1.2, 0]}>
        <boxGeometry args={[0.46, 0.62, 0.28]} />
        <meshStandardMaterial color={body} />
      </mesh>
      <mesh position={[0, 1.68, 0]}>
        <sphereGeometry args={[0.17, 14, 10]} />
        <meshStandardMaterial color="#c9b8a6" />
      </mesh>
      {who !== 'staff' && (
        <mesh position={[0, 1.82, 0.04]}>
          <cylinderGeometry args={[0.19, 0.19, 0.09, 14]} />
          <meshStandardMaterial color="#111111" />
        </mesh>
      )}
    </>
  );
}

function PacketGlyph({ packet, danger, big }: { packet: PacketKind; danger: boolean; big: boolean }) {
  const Icon = GLYPH[packet];
  return (
    <span className={`flex items-center gap-1 whitespace-nowrap border px-1 font-semibold ${big ? 'text-sm' : 'text-[11px]'} ${danger ? 'border-bad bg-bad text-bad-on' : 'border-fg bg-surface text-fg'}`}>
      <Icon aria-hidden="true" className={big ? 'h-4 w-4' : 'h-3 w-3'} />
      {PACKET_WORD[packet]}
    </span>
  );
}

/** A supplier's remote connection: grows from the van; supervised = steady solid line, open = moving dashes. */
function RemoteLine({ from, to, state, register }: { from: Vec3; to: Vec3; state: 'open' | 'supervised' | 'closed'; register: (o: THREE.Object3D | null) => void }) {
  const geometry = useDisposable(useMemo(() => linkGeometry([{ from, to }]), [from, to]));
  const material = useDisposable(useMemo(() => (state === 'open' ? flowMaterial(AMBER, { opacity: 1, dash: 0.5, gap: 0.3 }) : new THREE.LineBasicMaterial({ color: AMBER, toneMapped: false })), [state]));
  const ref = useRef<THREE.LineSegments>(null);
  useLayoutEffect(() => {
    ref.current?.computeLineDistances();
    register(ref.current);
    return () => register(null);
  }, [geometry, material, register]);
  return <lineSegments ref={ref} geometry={geometry} material={material} renderOrder={6} />;
}

// ---------- Module B: one animation per control ----------

const VERDICT_COLOUR: Record<FixVerdict, string> = { best: GREEN, acceptable: AMBER, ineffective: RED };

function ControlParts({ control, verdict }: { control: ControlKey; verdict: FixVerdict }) {
  const col = VERDICT_COLOUR[verdict];
  if (control === 'firewalls') {
    // A shield wall rises in front of the device; an ineffective fix leaves a gap in it.
    const gap = verdict === 'ineffective';
    return (
      <group position={[0, 0, 1.45]}>
        {(gap ? [-0.85, 0.85] : [0]).map((x) => (
          <mesh key={x} name="wall" position={[x, 0, 0]}>
            <boxGeometry args={[gap ? 1.1 : 2.8, 1, 0.1]} />
            <meshBasicMaterial color={verdict === 'ineffective' ? '#8c8c8c' : col} transparent opacity={0.5} depthWrite={false} toneMapped={false} />
          </mesh>
        ))}
        {gap && (
          <mesh name="gapmark" position={[0, 0.9, 0]}>
            <boxGeometry args={[0.5, 0.12, 0.12]} />
            <meshBasicMaterial color={RED} toneMapped={false} />
          </mesh>
        )}
      </group>
    );
  }
  if (control === 'securityUpdates') {
    return (
      <mesh name="ring" position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5}>
        <ringGeometry args={[1.3, 1.55, 64, 1]} />
        <meshBasicMaterial color={col} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
    );
  }
  if (control === 'malwareProtection') {
    return (
      <mesh name="beam" position={[0, 1.1, 0]}>
        <boxGeometry args={[0.08, 2.2, 2.2]} />
        <meshBasicMaterial color={col} transparent opacity={0.45} depthWrite={false} toneMapped={false} />
      </mesh>
    );
  }
  return null;
}

/** Per-frame animation of a control's 3D parts at progress p. */
function animateControl(o: THREE.Object3D, control: ControlKey, verdict: FixVerdict, p: number) {
  if (control === 'firewalls') {
    const h = verdict === 'acceptable' ? 0.55 : 1;
    o.traverse((c) => {
      if (c.name === 'wall') {
        const k = ease(clamp01(p / 0.6)) * 1.9 * h;
        c.scale.y = Math.max(0.001, k);
        c.position.y = k / 2;
      }
    });
  } else if (control === 'securityUpdates') {
    const limit = verdict === 'best' ? 1 : verdict === 'acceptable' ? 0.7 : 0.4;
    const ring = o.getObjectByName('ring') as THREE.Mesh | undefined;
    const idx = ring?.geometry.getIndex();
    if (ring && idx) ring.geometry.setDrawRange(0, Math.floor((idx.count * Math.min(limit, ease(clamp01(p / 0.75)))) / 6) * 6);
  } else if (control === 'malwareProtection') {
    const reach = verdict === 'best' ? 1 : verdict === 'acceptable' ? 0.6 : 0.25;
    const beam = o.getObjectByName('beam');
    if (beam) {
      const u = ease(clamp01(p / 0.8)) * reach;
      beam.position.x = -1.2 + 2.4 * u;
      beam.visible = p < 0.95;
    }
  }
}

const SETTINGS_ROWS = ['Default passwords', 'Unused accounts', 'Unneeded software'];

/** The card that plays over a device while a fix is applied. CSS-animated; reduced motion shows the end state. */
function ControlCard({ control, verdict, big }: { control: ControlKey; verdict: FixVerdict; big: boolean }) {
  const tone = verdict === 'best' ? 'text-ok-strong border-ok' : verdict === 'acceptable' ? 'text-warn-strong border-warn' : 'text-bad border-bad';
  const mark = verdict === 'best' ? '✓' : verdict === 'acceptable' ? '◆' : '▲';
  return (
    <span className={`fx-pop flex min-w-36 flex-col gap-1 whitespace-nowrap border bg-surface px-2 py-1.5 text-fg ${big ? 'text-sm' : 'text-xs'} ${tone.split(' ')[1]}`}>
      {control === 'secureConfiguration' && (
        <span className="flex flex-col gap-0.5">
          {SETTINGS_ROWS.map((r, i) => {
            const fails = (verdict === 'ineffective' && i >= 1) || (verdict === 'acceptable' && i === 2);
            return (
              <span key={r} className="fx-tick flex items-center justify-between gap-3" style={{ animationDelay: `${0.25 + i * 0.45}s` }}>
                {r}
                <span className={fails ? 'text-bad' : 'text-ok-strong'} aria-hidden="true">
                  {fails ? '✕' : '✓'}
                </span>
              </span>
            );
          })}
        </span>
      )}
      {control === 'userAccessControl' && (
        <span className="flex items-center gap-2">
          {verdict === 'ineffective' ? <LockOpen aria-hidden="true" className="h-5 w-5 text-bad" /> : <Lock aria-hidden="true" className="fx-snap h-5 w-5" />}
          {[0, 1, 2].map((i) => (
            <UserRound key={i} aria-hidden="true" className={`h-4 w-4 ${i > 0 && verdict !== 'ineffective' ? 'fx-fade-out' : ''}`} style={{ animationDelay: `${0.6 + i * 0.3}s` }} />
          ))}
        </span>
      )}
      <span className={`fx-tick font-semibold ${tone.split(' ')[0]}`} style={{ animationDelay: control === 'secureConfiguration' ? '1.7s' : '1.2s' }}>
        <span aria-hidden="true">{mark} </span>
        {CONTROL_TEXT[control][verdict]}
      </span>
    </span>
  );
}
