/**
 * Automatic 3D quality (pure, unit-tested). Three tiers inside the 3D view: High, Standard, Low. The governor only
 * ever steps down one tier at a time and never below Low: it can't switch to the 2D plan (only WebGL being
 * unavailable, or a context loss that can't be recovered, does that).
 *
 * It ignores short dips: a tier is dropped only after the frame rate has stayed low for `sustain` seconds of
 * continuous rendering, and never while the camera is moving, an effect is playing or the tab was hidden (any
 * long gap between frames restarts the count).
 */
export type Tier = 'high' | 'standard' | 'low';
export const TIERS: readonly Tier[] = ['high', 'standard', 'low'];

export function lowerTier(t: Tier): Tier {
  return TIERS[Math.min(TIERS.length - 1, TIERS.indexOf(t) + 1)]!;
}

export function parseTier(v: string | null | undefined): Tier | null {
  return v === 'high' || v === 'standard' || v === 'low' ? v : null;
}

export type GovernorOptions = {
  /** Frames per second below which a second counts as slow. */
  minFps?: number;
  /** Seconds of continuous slow frames before a tier is dropped. */
  sustain?: number;
  /** Seconds to wait after a drop before judging the new tier. */
  cooldown?: number;
  /** A gap between frames longer than this (tab switch, page busy loading) restarts the count. */
  maxGap?: number;
};

export type Governor = {
  /** One rendered frame: `dt` seconds since the last, `busy` while the camera moves or an effect plays. */
  frame(dt: number, busy: boolean): 'drop' | null;
  reset(): void;
};

export function createGovernor({ minFps = 30, sustain = 5, cooldown = 4, maxGap = 0.5 }: GovernorOptions = {}): Governor {
  let frames = 0;
  let time = 0;
  let slowFor = 0;
  let wait = cooldown;
  const restart = () => {
    frames = 0;
    time = 0;
    slowFor = 0;
  };
  return {
    frame(dt, busy) {
      if (dt > maxGap || busy) {
        restart();
        return null;
      }
      if (wait > 0) {
        wait -= dt;
        return null;
      }
      frames++;
      time += dt;
      if (time < 1) return null;
      const fps = frames / time;
      slowFor = fps < minFps ? slowFor + time : 0;
      frames = 0;
      time = 0;
      if (slowFor >= sustain) {
        restart();
        wait = cooldown;
        return 'drop';
      }
      return null;
    },
    reset() {
      restart();
      wait = cooldown;
    },
  };
}
