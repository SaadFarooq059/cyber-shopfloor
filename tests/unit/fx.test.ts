import { describe, expect, it } from 'vitest';
import { CompanySchema, ScenarioSchema, type Company } from '@/lib/schema';
import { FxCueSchema, type FxCue } from '@/lib/schema/fx';
import { buildLayout } from '@/lib/factory/layout';
import { parseSelector } from '@/lib/fx/select';
import { collectCues, eventTimes, machineAt, resolveCue, resolveSelector, sceneAt, scheduleCues, type Cue, type FxContext } from '@/lib/fx/engine';
import { loadValidContent } from '@/lib/content/load';
import { resolveScenario } from '@/lib/engine/tokens';
import { sampleCompany, validScenario } from './fixtures';

const company = (): Company => CompanySchema.parse(sampleCompany());
const ctx = (c = company()): FxContext => ({ company: c, layout: buildLayout(c) });
const cue = (c: FxCue, key = 'k', x = ctx()) => resolveCue(FxCueSchema.parse(c), key, x);

describe('fx selectors', () => {
  it('parses every selector form', () => {
    expect(parseSelector('asset:office:IT')).toEqual({ kind: 'asset', zone: 'office', categories: ['IT'], pick: 'first' });
    expect(parseSelector('asset:any:IT+Mobile:all')).toEqual({ kind: 'asset', zone: 'any', categories: ['IT', 'Mobile'], pick: 'all' });
    expect(parseSelector('asset:production:OT:2')).toMatchObject({ pick: 2 });
    expect(parseSelector('supplier:machineVendor')).toEqual({ kind: 'supplier', key: 'machineVendor' });
    expect(parseSelector('person:board')).toEqual({ kind: 'person', key: 'board' });
    expect(parseSelector('people:office')).toEqual({ kind: 'people', zone: 'office' });
    expect(parseSelector('zone:stores')).toEqual({ kind: 'zone', zone: 'stores' });
    for (const s of ['router', 'internet', 'carpark']) expect(parseSelector(s)).toEqual({ kind: s });
  });
  it('rejects names and malformed selectors', () => {
    for (const s of ['Yorvale', 'asset:office', 'asset:kitchen:IT', 'asset:office:Laptop', 'asset:office:IT:0', 'supplier:Ridge Steel', 'person:ceo', 'zone:'])
      expect(parseSelector(s), s).toBeNull();
  });
  it('the schema refuses a cue with a bad target', () => {
    expect(FxCueSchema.safeParse({ type: 'flow', packet: 'email', from: 'Ridge Steel', to: 'asset:office:IT' }).success).toBe(false);
    expect(FxCueSchema.safeParse({ type: 'flow', packet: 'email', from: 'internet', to: 'asset:office:IT', extra: 1 }).success).toBe(false);
    const sc = validScenario();
    sc.steps[0].fx = [{ type: 'beacon', target: 'asset:production:OT' }];
    expect(ScenarioSchema.safeParse(sc).success).toBe(true);
    sc.steps[0].fx = [{ type: 'beacon', target: 'the saw' }];
    expect(ScenarioSchema.safeParse(sc).success).toBe(false);
  });
  it('resolves to the cast, and falls back sensibly when a model lacks something', () => {
    const x = ctx();
    const [office] = resolveSelector(parseSelector('asset:office:IT')!, x);
    expect(x.company.assets.find((a) => a.id === office!.assetId)?.category).toBe('IT');
    const all = resolveSelector(parseSelector('asset:production:OT:all')!, x);
    expect(all.length).toBe(x.company.assets.filter((a) => a.category === 'OT' && x.company.zones.find((z) => z.id === a.zoneId)?.type === 'production').length);
    // No IoT in the office: falls back to something in the office, never empty.
    expect(resolveSelector(parseSelector('asset:office:IoT')!, x).length).toBe(1);
    // A supplier kind the model lacks: the internet.
    const noVendor: Company = { ...x.company, suppliers: [] };
    expect(resolveSelector(parseSelector('supplier:machineVendor')!, { company: noVendor, layout: buildLayout(noVendor) })[0]?.key).toBe('internet');
  });
});

describe('every scenario effect works for every company model', () => {
  const content = loadValidContent();
  for (const c of content.companies) {
    for (const raw of content.scenarios) {
      it(`${raw.id} on ${c.id}`, () => {
        const sc = resolveScenario(raw, c);
        const x = ctx(c);
        let n = 0;
        for (const step of sc.steps) {
          const lists = [step.fx ?? [], ...(step.type === 'decision' ? step.choices.map((ch) => ch.fx ?? []) : [])];
          for (const fx of lists)
            for (const f of fx) {
              const r = resolveCue(f, `k${n++}`, x);
              expect(r.events.length).toBeGreaterThan(0);
              for (const e of r.events) {
                expect(e.text).not.toMatch(/\{\{|missing:|undefined/);
                expect(e.at).toBeGreaterThanOrEqual(0);
                expect(e.at).toBeLessThanOrEqual(1);
              }
            }
        }
        expect(n).toBeGreaterThan(0);
      });
    }
  }
});

describe('collecting a run', () => {
  const sc = ScenarioSchema.parse({
    ...validScenario(),
  });
  it('orders step cues, then the chosen choice, and includes a pending choice once its feedback shows', () => {
    const s = structuredClone(sc);
    const first = s.steps.find((x) => x.id === s.startStepId)!;
    first.fx = [{ type: 'glint', target: 'carpark' }];
    const decision = s.steps.find((x) => x.type === 'decision')!;
    if (decision.type !== 'decision') throw new Error();
    decision.choices[0]!.fx = [{ type: 'beacon', target: 'asset:production:OT', on: true }];
    const path = [first.id, decision.id];
    expect(collectCues(s, path, []).map((c) => c.key)).toEqual([`${first.id}#0`]);
    const pending = { stepId: decision.id, choiceId: decision.choices[0]!.id };
    expect(collectCues(s, path, [], pending).map((c) => c.key)).toEqual([`${first.id}#0`, `${decision.id}/${pending.choiceId}#0`]);
    // Committing the same choice keeps the same key, so the effect doesn't replay.
    expect(collectCues(s, path, [pending]).map((c) => c.key)).toEqual([`${first.id}#0`, `${decision.id}/${pending.choiceId}#0`]);
  });
});

describe('scheduling', () => {
  const mk = (key: string, duration: number, parallel = false): Cue => ({ key, kind: 'glint', target: { key: 'x', name: 'x', pos: [0, 0, 0] }, duration, events: [{ at: 0, text: key }], parallel });
  it('queues new cues after the ones playing; parallel cues start together', () => {
    const s = scheduleCues([mk('a', 2), mk('b', 1, true), mk('c', 1)], new Map(), 10, 1, false);
    expect(s.map((c) => [c.start, c.end])).toEqual([
      [10, 12],
      [10, 11],
      [12, 13],
    ]);
  });
  it('keeps known start times, stretches for trainer speed, and is instant under reduced motion', () => {
    const known = new Map([['a', 5]]);
    const s = scheduleCues([mk('a', 2), mk('b', 1)], known, 6, 1.5, false);
    expect(s[0]!.start).toBe(5);
    expect(s[1]!.start).toBe(8); // after a ends (5 + 2×1.5)
    expect(s[1]!.end - s[1]!.start).toBe(1.5);
    const r = scheduleCues([mk('a', 2)], new Map(), 6, 1, true);
    expect(r[0]!.end).toBeLessThan(6);
    expect(sceneAt(r, 6).active).toBe(false);
  });
});

describe('scene at time t', () => {
  it('spread turns assets red hop by hop and says so for each hop', () => {
    const x = ctx();
    const c = cue({ type: 'spread', from: 'asset:engineering:IT', to: ['router', 'asset:production:OT:all'] }, 'sp', x);
    if (c.kind !== 'spread') throw new Error();
    const [s] = scheduleCues([c], new Map(), 0, 1, false);
    const hops = c.to.length;
    expect(sceneAt([s!], 0.01).red.size).toBe(1);
    expect(sceneAt([s!], s!.end * (1 / hops) + 0.01).red.size).toBe(2);
    expect(sceneAt([s!], s!.end + 1).red.size).toBe(hops + 1);
    expect(sceneAt([s!], s!.end / 2).pulses).toHaveLength(1);
    const texts = eventTimes([s!]).map((e) => e.text);
    for (const n of c.to) expect(texts).toContain(`Infection spread to ${n.name}.`);
  });
  it('a stopping machine winds down slowly, then stays stopped', () => {
    const c = cue({ type: 'machineState', target: 'asset:production:OT', state: 'stopping' });
    const [s] = scheduleCues([c], new Map(), 0, 1, false);
    const id = c.kind === 'machine' ? c.target[0]!.assetId! : '';
    expect(s!.end).toBeGreaterThan(3);
    const a = machineAt([s!], id, s!.end * 0.25)!;
    const b = machineAt([s!], id, s!.end * 0.75)!;
    expect(a.mode).toBe('stopping');
    expect(b.speed).toBeLessThan(a.speed);
    expect(machineAt([s!], id, s!.end + 5)).toEqual({ mode: 'stopped', speed: 0 });
  });
  it('screens lock one after another', () => {
    const c = cue({ type: 'screenLock', target: 'asset:any:IT+Mobile:all' });
    if (c.kind !== 'lock') throw new Error();
    const [s] = scheduleCues([c], new Map(), 0, 1, false);
    const n = c.target.length;
    expect(n).toBeGreaterThan(1);
    const mid = sceneAt([s!], s!.end * (1.5 / n));
    expect([...mid.locks.values()].filter((p) => p >= 1).length).toBe(1);
    expect([...sceneAt([s!], s!.end + 1).locks.values()].every((p) => p === 1)).toBe(true);
  });
  it('a blocked packet bounces off a shield and never arrives; a closed remote line disappears', () => {
    const b = cue({ type: 'block', packet: 'money', from: 'asset:office:IT', to: 'internet' });
    const [s] = scheduleCues([b], new Map(), 0, 1, false);
    expect(sceneAt([s!], s!.end * 0.6).shields).toHaveLength(1);
    expect(sceneAt([s!], s!.end * 0.95).packets).toHaveLength(0);
    const open = cue({ type: 'remoteLine', from: 'supplier:machineVendor', to: 'asset:production:OT', state: 'supervised' }, 'l1');
    const closed = cue({ type: 'remoteLine', from: 'supplier:machineVendor', to: 'asset:production:OT', state: 'closed' }, 'l2');
    const s2 = scheduleCues([open, closed], new Map(), 0, 1, false);
    expect(sceneAt(s2, s2[0]!.end + 0.01).lines).toHaveLength(1);
    expect(sceneAt(s2, s2[1]!.end + 0.01).lines).toHaveLength(0);
  });
  it('nothing flashes more than 3 times a second: glints flash twice over at least 2 seconds', () => {
    const g = cue({ type: 'glint', target: 'carpark' });
    expect(2 / g.duration).toBeLessThan(3);
  });
});

describe('Module B effects', () => {
  it('a fix plays its control and says how well it worked', async () => {
    const { controlCue, scopeCue } = await import('@/lib/fx/engine');
    const x = ctx();
    const asset = x.company.assets[0]!;
    const best = controlCue(x, 'f1', asset.id, 'firewalls', 'best')!;
    const bad = controlCue(x, 'f2', asset.id, 'firewalls', 'ineffective')!;
    expect(best.events[0]!.text).toMatch(/firewall up/i);
    expect(bad.events[0]!.text).toMatch(/gap in the firewall/i);
    expect(controlCue(x, 'f3', 'no-such-asset', 'firewalls', 'best')).toBeNull();
    expect(scopeCue(x, 's1', asset.id, 'in')!.events[0]!.text).toMatch(/inside the scope boundary/);
    expect(scopeCue(x, 's2', asset.id, 'advice')!.events[0]!.text).toMatch(/check \/ seek advice/);
    // A control cue is transient: gone once played (the status ring shows the result).
    const [s] = scheduleCues([best], new Map(), 0, 1, false);
    expect(sceneAt([s!], 1).controls).toHaveLength(1);
    expect(sceneAt([s!], s!.end + 0.1).controls).toHaveLength(0);
  });
  it('the scope boundary is the convex hull of the in-scope devices', async () => {
    const { hull } = await import('@/components/fx/ScopeBoundary');
    const h = hull([
      [0, 0],
      [4, 0],
      [4, 4],
      [0, 4],
      [2, 2],
      [1, 3],
    ]);
    expect(h).toHaveLength(4);
    expect(h).not.toContainEqual([2, 2]);
  });
});

describe('Module C effects', () => {
  it('spotlight lands on the sample, test files bounce or get through, MFA prompts are shown or not', async () => {
    const { spotlightCue, testFileCue, mfaCue, radarCue } = await import('@/lib/fx/engine');
    const x = ctx();
    const ids = x.company.assets.filter((a) => a.category === 'IT').map((a) => a.id);
    const spot = spotlightCue(x, 'sp', ids, ids.slice(0, 1), 'sweep')!;
    const [s] = scheduleCues([spot], new Map(), 0, 1, false);
    expect(sceneAt([s!], s!.end * 0.3).spotlights[0]!.landed).toHaveLength(0);
    expect(sceneAt([s!], s!.end * 0.9).spotlights[0]!.landed).toHaveLength(1);
    expect(eventTimes([s!]).map((e) => e.text).join(' ')).toMatch(/picks the sample at random/);
    expect(spotlightCue(x, 'r', ids, ids.slice(0, 1), 'brackets')!.events[1]!.text).toMatch(/new random sample for the retest/);

    const blocked = testFileCue(x, 't1', ids[0]!, true)!;
    const through = testFileCue(x, 't2', ids[0]!, false)!;
    const sched = scheduleCues([through], new Map(), 0, 1, false);
    const end = sceneAt(sched, sched[0]!.end + 0.1);
    expect(end.red.has(ids[0]!)).toBe(true);
    expect(end.redLabel.get(ids[0]!)).toBe('Got through');
    expect(blocked.events[0]!.text).toMatch(/blocked/);

    const cloud = x.company.assets.filter((a) => a.category === 'Cloud').map((a) => a.id);
    const m = mfaCue(x, 'm', cloud.map((id, i) => ({ assetId: id, ok: i % 2 === 0 })))!;
    expect(m.events.some((e) => /no MFA prompt/.test(e.text))).toBe(cloud.length > 1);
    expect(radarCue(x, 'r', []).events[0]!.text).toMatch(/External scan/);
  });
});
