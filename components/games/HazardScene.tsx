'use client';

/**
 * The 3D picture for Spot the hazards: the company's factory, framed on one area, with a simple prop for each
 * inspection point (a note on a screen, a USB stick, an open door, a person…). Click or tap a prop to inspect it.
 * Points already judged get a small marker. Loaded only when the game starts.
 */
import { useMemo, useState } from 'react';
import { Html } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import Factory3D from '@/components/factory/Factory3D';
import type { Company } from '@/lib/schema/company';
import type { FactoryLayout } from '@/lib/factory/layout';
import type { PlacedSpot } from '@/lib/games/spot';
import type { Rect } from '@/lib/factory/layout';

const NO_STATUS = new Map();
const INK = '#151515';
const YELLOW = '#ffcc00';
const GREY = '#8c8c8c';
const PAPER = '#f4f4f0';
const LIT = '#d8f3ff';
const DARK = '#24324a';

function Prop({ s, selected }: { s: PlacedSpot; selected: boolean }) {
  const bad = s.spot.look === 'bad';
  const ring = selected ? (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
      <ringGeometry args={[0.65, 0.85, 40]} />
      <meshBasicMaterial color={YELLOW} />
    </mesh>
  ) : null;
  const table = (h = 0.75) => (
    <mesh position={[0, h / 2, 0]}>
      <boxGeometry args={[0.9, h, 0.6]} />
      <meshStandardMaterial color={GREY} />
    </mesh>
  );
  let body: React.ReactNode = null;
  switch (s.spot.prop) {
    case 'note':
    case 'screen':
      body = (
        <>
          {table()}
          <mesh position={[0, 1.05, 0]}>
            <boxGeometry args={[0.7, 0.45, 0.06]} />
            <meshStandardMaterial color={INK} />
          </mesh>
          <mesh position={[0, 1.05, 0.035]}>
            <planeGeometry args={[0.62, 0.38]} />
            <meshBasicMaterial color={s.spot.prop === 'screen' && bad ? LIT : DARK} />
          </mesh>
          {s.spot.prop === 'note' && (
            <mesh position={[0.3, 1.2, 0.045]} rotation={[0, 0, 0.15]}>
              <planeGeometry args={[0.16, 0.16]} />
              <meshBasicMaterial color={YELLOW} />
            </mesh>
          )}
        </>
      );
      break;
    case 'usb':
    case 'phone':
    case 'tablet':
    case 'laptop':
    case 'paper': {
      const top = s.spot.prop === 'laptop' ? (
        <>
          <mesh position={[0, 0.78, 0]}>
            <boxGeometry args={[0.45, 0.03, 0.32]} />
            <meshStandardMaterial color={INK} />
          </mesh>
          <mesh position={[0, 0.93, -0.15]} rotation={[-0.25, 0, 0]}>
            <boxGeometry args={[0.45, 0.3, 0.02]} />
            <meshBasicMaterial color={LIT} />
          </mesh>
        </>
      ) : s.spot.prop === 'paper' ? (
        <mesh position={[0, 0.8, 0]} rotation={[0, 0.2, 0]}>
          <boxGeometry args={[0.3, 0.06, 0.42]} />
          <meshStandardMaterial color={PAPER} />
        </mesh>
      ) : (
        <mesh position={[0, 0.78, 0]}>
          <boxGeometry args={s.spot.prop === 'usb' ? [0.14, 0.04, 0.06] : s.spot.prop === 'phone' ? [0.09, 0.02, 0.17] : [0.3, 0.025, 0.22]} />
          <meshBasicMaterial color={s.spot.prop === 'usb' ? YELLOW : bad ? LIT : DARK} />
        </mesh>
      );
      body = (
        <>
          {table()}
          {top}
        </>
      );
      break;
    }
    case 'door':
      body = (
        <>
          <mesh position={[-0.55, 1.05, 0]}>
            <boxGeometry args={[0.1, 2.1, 0.12]} />
            <meshStandardMaterial color={INK} />
          </mesh>
          <mesh position={[0.55, 1.05, 0]}>
            <boxGeometry args={[0.1, 2.1, 0.12]} />
            <meshStandardMaterial color={INK} />
          </mesh>
          <group position={[-0.5, 0, 0]} rotation={[0, bad ? -1.2 : 0, 0]}>
            <mesh position={[0.5, 1.0, 0]}>
              <boxGeometry args={[1.0, 2.0, 0.06]} />
              <meshStandardMaterial color={YELLOW} />
            </mesh>
          </group>
          {bad && (
            <mesh position={[0.1, 0.25, 0.45]}>
              <cylinderGeometry args={[0.1, 0.1, 0.5, 12]} />
              <meshStandardMaterial color="#c62828" />
            </mesh>
          )}
        </>
      );
      break;
    case 'person':
      body = (
        <>
          <mesh position={[0, 0.75, 0]}>
            <cylinderGeometry args={[0.24, 0.28, 1.5, 12]} />
            <meshStandardMaterial color={GREY} />
          </mesh>
          <mesh position={[0, 1.7, 0]}>
            <sphereGeometry args={[0.2, 16, 12]} />
            <meshStandardMaterial color="#d9b99b" />
          </mesh>
          {!bad && (
            <mesh position={[0.08, 1.2, 0.27]}>
              <planeGeometry args={[0.16, 0.2]} />
              <meshBasicMaterial color={YELLOW} />
            </mesh>
          )}
        </>
      );
      break;
    case 'cabinet':
      body = (
        <>
          <mesh position={[0, 0.8, 0]}>
            <boxGeometry args={[0.8, 1.6, 0.5]} />
            <meshStandardMaterial color={INK} />
          </mesh>
          <group position={[-0.4, 0, 0.26]} rotation={[0, bad ? -1.3 : 0, 0]}>
            <mesh position={[0.4, 0.8, 0]}>
              <boxGeometry args={[0.8, 1.55, 0.03]} />
              <meshStandardMaterial color={bad ? GREY : '#3a3a3a'} />
            </mesh>
          </group>
          {bad && (
            <mesh position={[0, 1.1, 0.26]}>
              <boxGeometry args={[0.6, 0.12, 0.02]} />
              <meshBasicMaterial color="#3ddc84" />
            </mesh>
          )}
        </>
      );
      break;
  }
  return (
    <>
      {ring}
      {body}
    </>
  );
}

export default function HazardScene({
  company,
  layout,
  zoneId,
  box,
  spots,
  selected,
  judged,
  onPick,
  theme,
  reducedMotion,
  onGlFailed,
}: {
  company: Company;
  layout: FactoryLayout;
  zoneId: string | null;
  box: (Rect & { y: number }) | null;
  spots: PlacedSpot[];
  selected: string | null;
  /** Spot id → the marker text once judged (e.g. "✓ 3"). */
  judged: Map<string, string>;
  onPick: (id: string) => void;
  theme: 'light' | 'dark';
  reducedMotion: boolean;
  onGlFailed: () => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const layers = useMemo(() => ({ areas: true, devices: true, people: false, network: false, suppliers: false, dataflows: false, scope: false, findings: false, sample: false, ce: false }), []);
  return (
    <Factory3D
      company={company}
      layout={layout}
      statuses={NO_STATUS}
      selection={null}
      onSelect={() => undefined}
      focusZoneId={zoneId}
      focusBox={box}
      cameraToken={0}
      reducedMotion={reducedMotion}
      theme={theme}
      layers={layers}
      life={false}
      onGlFailed={onGlFailed}
    >
      {spots.map((s) => (
        <group
          key={s.spot.id}
          position={s.position}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            onPick(s.spot.id);
          }}
          onPointerOver={(e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            setHover(s.spot.id);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHover(null);
            document.body.style.cursor = '';
          }}
        >
          {/* Larger than life, so each thing to inspect is easy to see and tap. */}
          <group scale={1.7}>
            <Prop s={s} selected={selected === s.spot.id || hover === s.spot.id} />
          </group>
          {/* A generous invisible hit area, so props are easy to tap. */}
          <mesh position={[0, 1.7, 0]}>
            <boxGeometry args={[2.2, 3.6, 2.2]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          {judged.has(s.spot.id) && (
            <Html position={[0, 3.9, 0]} center style={{ pointerEvents: 'none' }} zIndexRange={[30, 20]}>
              <span className="badge whitespace-nowrap border-fg bg-brand text-brand-fg" data-spot-marker={s.spot.id}>
                {judged.get(s.spot.id)}
              </span>
            </Html>
          )}
        </group>
      ))}
    </Factory3D>
  );
}
