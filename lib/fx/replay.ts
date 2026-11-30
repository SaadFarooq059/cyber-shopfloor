/**
 * Incident replay: rebuilds a finished scenario's effects from its saved actions and lays them on one timeline
 * starting at 0, so the factory can play, pause and scrub through them. Pure (engine functions only).
 */
import type { Scenario } from '@/lib/schema/scenario';
import type { Action } from '@/lib/engine/run';
import { replay as replayRun } from '@/lib/engine/run';
import { collectCues, cueNodes, eventTimes, resolveCue, scheduleCues, type FxContext, type Scheduled } from './engine';

export type Replay = { scheduled: Scheduled[]; total: number; events: { time: number; text: string }[] };

export function buildReplay(scenario: Scenario, actions: Action[], ctx: FxContext): Replay {
  const run = replayRun(scenario, actions);
  const raw = collectCues(scenario, run.path, run.decisions);
  const cues = raw.map((r) => resolveCue(r.cue, r.key, ctx));
  const scheduled = scheduleCues(cues, new Map(), 0, 1, false);
  const total = scheduled.reduce((m, s) => Math.max(m, s.end), 0);
  const events = eventTimes(scheduled).map((e) => ({ time: e.time, text: e.text }));
  return { scheduled, total, events };
}

/**
 * Asset and supplier ids involved in whatever is playing at time t (supplier node keys are "sup:<id>"), so the 2D
 * plan can light up the same things as the 3D effects.
 */
export function activeIdsAt(scheduled: Scheduled[], t: number): Set<string> {
  const ids = new Set<string>();
  for (const c of scheduled) {
    if (t < c.start || t > c.end + 0.5) continue;
    for (const n of cueNodes(c)) {
      if (n.assetId) ids.add(n.assetId);
      else if (n.key.startsWith('sup:')) ids.add(n.key.slice(4));
    }
  }
  return ids;
}
