'use client';

/** The 3D factory with the effects layer inside it. One lazy chunk, loaded with the 3D view. */
import Factory3D, { type Factory3DProps } from '@/components/factory/Factory3D';
import { PALETTE } from '@/components/factory/palette';
import type { Scheduled } from '@/lib/fx/engine';
import { FxLayer } from './FxLayer';

export default function FxCanvas({ scheduled, scale, clock, clockTick, ...props }: Factory3DProps & { scheduled: Scheduled[]; scale: number; clock?: () => number; clockTick?: number }) {
  return (
    <Factory3D {...props}>
      <FxLayer scheduled={scheduled} layout={props.layout} palette={PALETTE[props.theme]} reducedMotion={props.reducedMotion} scale={scale} clock={clock} clockTick={clockTick} />
      {props.children}
    </Factory3D>
  );
}
