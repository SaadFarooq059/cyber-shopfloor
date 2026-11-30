'use client';

import { useSyncExternalStore } from 'react';
import type { FactoryLayout, Rect } from '@/lib/factory/layout';
import type { CameraStore } from '@/lib/client/cameraStore';

/**
 * Mini-map in the corner of the 3D view: the areas from above, a dot for where the camera is looking and a wedge for
 * where it's looking from. Click to move the camera there. (Keyboard users move the camera with the arrow and
 * W A S D keys, so the map itself is a pointer shortcut and hidden from assistive technology.)
 */
export function MiniMap({
  layout,
  extent,
  store,
  onMove,
}: {
  layout: FactoryLayout;
  extent: Rect;
  store: CameraStore;
  onMove: (x: number, z: number) => void;
}) {
  const camera = useSyncExternalStore(store.subscribe, store.get, () => null);
  const pad = 2;
  const vb = { x: extent.x - pad, z: extent.z - pad, w: extent.w + pad * 2, d: extent.d + pad * 2 };
  const click = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onMove(vb.x + ((e.clientX - r.left) / r.width) * vb.w, vb.z + ((e.clientY - r.top) / r.height) * vb.d);
  };
  const t = camera?.target;
  const p = camera?.position;
  return (
    <div className="pointer-events-auto absolute bottom-2 right-2 z-10 w-36 border border-border-strong bg-surface/90 sm:w-44" aria-hidden="true" data-testid="minimap">
      <svg viewBox={`${vb.x} ${vb.z} ${vb.w} ${vb.d}`} className="block w-full cursor-crosshair" onClick={click}>
        <rect x={vb.x} y={vb.z} width={vb.w} height={vb.d} fill="var(--surface-2)" />
        {layout.zones.map((z) => (
          <rect
            key={z.zoneId}
            x={z.rect.x}
            y={z.rect.z}
            width={z.rect.w}
            height={z.rect.d}
            fill={z.kind === 'cloud' ? 'none' : 'var(--surface)'}
            stroke="var(--fg)"
            strokeWidth={0.35}
            strokeDasharray={z.kind === 'cloud' ? '1 0.8' : undefined}
          />
        ))}
        {t && p && (
          <>
            <line x1={p[0]} y1={p[1]} x2={t[0]} y2={t[1]} stroke="var(--fg)" strokeWidth={0.5} strokeDasharray="1 0.6" />
            <circle cx={p[0]} cy={p[1]} r={1.3} fill="var(--fg)" />
            <circle cx={t[0]} cy={t[1]} r={1.6} fill="var(--brand)" stroke="#111111" strokeWidth={0.5} data-target={`${t[0].toFixed(1)},${t[1].toFixed(1)}`} />
          </>
        )}
      </svg>
    </div>
  );
}
