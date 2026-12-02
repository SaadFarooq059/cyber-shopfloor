/**
 * Every Awareness scenario (A1–A16): plays on both company models, every path finishes in a few steps, has a track,
 * and its 3D effects resolve for each company. Plus the new walking-figure effect (A10, A13).
 */
import { describe, expect, it } from 'vitest';
import { loadValidContent } from '@/lib/content/load';
import { missingForScenario, resolveScenario } from '@/lib/engine/tokens';
import { nextIds, type Scenario } from '@/lib/schema/scenario';
import { buildLayout } from '@/lib/factory/layout';
import { resolveCue, sceneAt, scheduleCues } from '@/lib/fx/engine';
import { siteExtras } from '@/lib/factory/site';
import { TRACKS } from '@/lib/schema/keys';

const { companies, scenarios } = loadValidContent();

/** Longest number of steps from the start to an end. */
function longestPath(sc: Scenario): number {
  const byId = new Map(sc.steps.map((s) => [s.id, s]));
  const depth = (id: string): number => 1 + Math.max(0, ...nextIds(byId.get(id)!).map((n) => (n ? depth(n) : 0)));
  return depth(sc.startStepId);
}

describe('Awareness scenarios', () => {
  it('there are 16, A1 to A16, in every track', () => {
    expect(scenarios.map((s) => s.id)).toEqual(Array.from({ length: 16 }, (_, i) => `A${i + 1}`));
    for (const t of TRACKS) expect(scenarios.some((s) => s.track === t), t).toBe(true);
  });

  it.each(scenarios.map((s) => [s.id, s] as const))('%s plays on both company models with nothing left unfilled', (_id, sc) => {
    for (const c of companies) {
      expect(missingForScenario(sc, c), `${sc.id} on ${c.name}`).toEqual([]);
      const text = JSON.stringify(resolveScenario(sc, c));
      expect(text, `${sc.id} on ${c.name}`).not.toMatch(/\{\{/);
    }
  });

  it.each(scenarios.map((s) => [s.id, s] as const))('%s is short enough for a five-minute slot and its effects resolve', (_id, sc) => {
    expect(sc.estimatedMinutes).toBeLessThanOrEqual(5);
    expect(longestPath(sc)).toBeLessThanOrEqual(6);
    for (const c of companies) {
      const ctx = { company: c, layout: buildLayout(c, 'scene') };
      const cues = sc.steps.flatMap((s) => [...(s.fx ?? []), ...(s.type === 'decision' ? s.choices.flatMap((ch) => ch.fx ?? []) : [])]);
      cues.forEach((cue, i) => expect(() => resolveCue(cue, `${sc.id}-${i}`, ctx)).not.toThrow());
    }
  });

  it('scenarios beyond the handout say so, and still name the nearest learning aid', () => {
    const beyond = scenarios.filter((s) => s.beyondHandout);
    expect(beyond.map((s) => s.id).sort()).toEqual(['A10', 'A11', 'A12', 'A15', 'A16', 'A8'].sort());
    for (const s of beyond) expect(s.learningAidRefs.length).toBeGreaterThan(0);
  });

  it('the tailgater walks in through the site gate and onto the shop floor, and stays there', () => {
    const company = companies[0]!;
    const layout = buildLayout(company, 'scene');
    const ctx = { company, layout };
    const a10 = scenarios.find((s) => s.id === 'A10')!;
    const risky = a10.steps.find((s) => s.id === 'd1')!;
    if (risky.type !== 'decision') throw new Error('d1 is a decision');
    const walk = risky.choices.find((c) => c.verdict === 'risky')!.fx![0]!;
    const cue = resolveCue(walk, 'w', ctx);
    expect(cue.kind).toBe('walk');
    if (cue.kind !== 'walk') return;
    const gate = siteExtras(layout).gate;
    expect(cue.from.pos[0]).toBeCloseTo(gate[0]);
    expect(cue.from.pos[2]).toBeCloseTo(gate[1]);
    const [s] = scheduleCues([cue], new Map(), 0, 1, false);
    const start = sceneAt([s!], s!.start).walkers[0]!;
    const end = sceneAt([s!], s!.end + 5).walkers[0]!;
    expect(start.pos[0]).toBeCloseTo(gate[0]);
    expect(end.pos[0]).toBeCloseTo(cue.to.pos[0]);
    expect(end.pos[2]).toBeCloseTo(cue.to.pos[2]);
    expect(end.who).toBe('visitor');
  });
});
