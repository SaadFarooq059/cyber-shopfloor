import { describe, expect, it } from 'vitest';
import { createGovernor, lowerTier, parseTier, TIERS, type Tier } from '@/lib/client/quality';

/** Feeds `seconds` of frames at `fps`, returns how many drops were asked for. */
function run(g: ReturnType<typeof createGovernor>, fps: number, seconds: number, busy = false): number {
  let drops = 0;
  for (let t = 0; t < seconds; t += 1 / fps) if (g.frame(1 / fps, busy) === 'drop') drops++;
  return drops;
}

describe('automatic 3D quality', () => {
  it('steps down one tier at a time and never leaves the 3D tiers', () => {
    let t: Tier = 'high';
    const seen: string[] = [t];
    for (let i = 0; i < 10; i++) seen.push((t = lowerTier(t)));
    expect(new Set(seen)).toEqual(new Set(TIERS));
    expect(t).toBe('low');
    expect(parseTier('2d')).toBeNull();
    expect(parseTier('standard')).toBe('standard');
  });

  it('a sustained low frame rate drops a tier, a long low spell only ever drops to Low', () => {
    const g = createGovernor();
    let tier: Tier = 'high';
    for (let i = 0; i < 12; i++) if (run(g, 12, 2) > 0) tier = lowerTier(tier);
    expect(tier).toBe('low');
  });

  it('ignores short dips (under 5 seconds)', () => {
    const g = createGovernor();
    run(g, 60, 5); // past the start-up cool-down
    let drops = 0;
    for (let i = 0; i < 10; i++) drops += run(g, 15, 3) + run(g, 60, 2);
    expect(drops).toBe(0);
  });

  it('never drops while the camera moves or an effect plays', () => {
    const g = createGovernor();
    expect(run(g, 10, 60, true)).toBe(0);
  });

  it('a tab switch (a long gap between frames) restarts the count', () => {
    const g = createGovernor();
    run(g, 60, 5);
    let drops = 0;
    for (let i = 0; i < 6; i++) {
      drops += run(g, 15, 4);
      expect(g.frame(8, false)).toBeNull(); // hidden tab for 8 seconds
    }
    expect(drops).toBe(0);
  });

  it('drops after 5 seconds of continuous slow frames', () => {
    const g = createGovernor();
    run(g, 60, 5);
    expect(run(g, 15, 4.5)).toBe(0);
    expect(run(g, 15, 1.6)).toBe(1);
  });
});
