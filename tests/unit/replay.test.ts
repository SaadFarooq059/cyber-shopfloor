import { describe, expect, it } from 'vitest';
import { loadValidContent } from '@/lib/content/load';
import { buildLayout } from '@/lib/factory/layout';
import { resolveScenario } from '@/lib/engine/tokens';
import { activeIdsAt, buildReplay } from '@/lib/fx/replay';

const c = loadValidContent();
const company = c.companies.find((x) => x.id === 'yorvale')!;
const layout = buildLayout(company);
const a1 = resolveScenario(c.scenarios.find((s) => s.id === 'A1')!, company);

describe('incident replay', () => {
  it('rebuilds a finished run as a timeline from 0 with its events in order', () => {
    const r = buildReplay(a1, [{ type: 'next' }, { type: 'choose', choiceId: 'c3' }, { type: 'next' }, { type: 'choose', choiceId: 'c5' }], { company, layout });
    expect(r.scheduled.length).toBeGreaterThan(0);
    expect(r.scheduled[0]!.start).toBe(0);
    expect(r.total).toBeGreaterThan(0);
    expect(r.events.map((e) => e.time)).toEqual([...r.events.map((e) => e.time)].sort((x, y) => x - y));
    expect(r.events[0]!.text).toMatch(/email/i);
  });

  it('knows which devices an effect involves at a moment, and none after the end', () => {
    const r = buildReplay(a1, [{ type: 'next' }, { type: 'choose', choiceId: 'c3' }], { company, layout });
    expect(activeIdsAt(r.scheduled, 0.5).size).toBeGreaterThan(0);
    expect(activeIdsAt(r.scheduled, r.total + 5).size).toBe(0);
  });
});
