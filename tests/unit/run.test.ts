import { describe, expect, it } from 'vitest';
import { ScenarioSchema, type Scenario } from '@/lib/schema';
import {
  addEffects,
  applyAction,
  effectiveActions,
  emptyMeters,
  meterLevel,
  overlappingFlags,
  replay,
  scoreFlags,
  segmentBody,
  startRun,
  undo,
  worstVerdict,
} from '@/lib/engine/run';
import { validScenario } from './fixtures';

const withSequence = (): Scenario => {
  const s = validScenario();
  s.steps[2] = { id: 'o1', type: 'outcome', title: 'Fraud stopped', body: 'Well done.' };
  s.steps[1].choices[0].next = 'q1';
  s.steps.push({
    id: 'q1', type: 'sequence', prompt: 'Order', learningAidRef: 'AW-05', next: 'o1',
    items: [{ id: 'b', label: 'B' }, { id: 'a', label: 'A' }, { id: 'c', label: 'C' }],
    correctOrder: ['a', 'b', 'c'],
  });
  return ScenarioSchema.parse(s);
};
const basic = (): Scenario => ScenarioSchema.parse(validScenario());

describe('meters', () => {
  it('adds damage and caps each meter at 0–100', () => {
    let m = addEffects(emptyMeters(), { production: 40, people: 10 });
    m = addEffects(m, { production: 40 });
    m = addEffects(m, { production: 40 });
    expect(m).toEqual({ people: 10, production: 100, information: 0, reputation: 0 });
  });
  it('labels levels in words, never colour alone', () => {
    expect([0, 24, 25, 49, 50, 74, 75, 100].map(meterLevel)).toEqual(['Low', 'Low', 'Moderate', 'Moderate', 'High', 'High', 'Severe', 'Severe']);
  });
});

describe('run engine', () => {
  it('starts at the start step', () => {
    expect(startRun(basic())).toMatchObject({ stepId: 's1', path: ['s1'], finished: false });
  });
  it('plays a risky path to its outcome and records the decision', () => {
    const s = basic();
    const r = replay(s, [{ type: 'next' }, { type: 'choose', choiceId: 'c3' }]);
    expect(r.stepId).toBe('o2');
    expect(r.finished).toBe(true);
    expect(r.path).toEqual(['s1', 'd1', 'o2']);
    expect(r.meters.production).toBe(20);
    expect(r.decisions).toHaveLength(1);
    expect(r.decisions[0]).toMatchObject({ choiceId: 'c3', verdict: 'risky', learningAidRef: 'AW-02' });
    expect(worstVerdict(r)).toBe('risky');
  });
  it('ignores actions that do not fit the current step', () => {
    const s = basic();
    const start = startRun(s);
    expect(applyAction(s, start, { type: 'choose', choiceId: 'c1' })).toBe(start);
    const atDecision = applyAction(s, start, { type: 'next' });
    expect(applyAction(s, atDecision, { type: 'next' })).toBe(atDecision);
    expect(applyAction(s, atDecision, { type: 'choose', choiceId: 'nope' })).toBe(atDecision);
  });
  it('does nothing once finished', () => {
    const s = basic();
    const done = replay(s, [{ type: 'next' }, { type: 'choose', choiceId: 'c1' }]);
    expect(applyAction(s, done, { type: 'next' })).toBe(done);
  });
  it('undo drops the last effective action', () => {
    const s = basic();
    const actions = [{ type: 'next' }, { type: 'next' }, { type: 'choose', choiceId: 'c2' }] as const;
    expect(effectiveActions(s, [...actions])).toEqual([{ type: 'next' }, { type: 'choose', choiceId: 'c2' }]);
    expect(replay(s, undo(s, [...actions])).stepId).toBe('d1');
  });
  it('scores a sequence step by position', () => {
    const s = withSequence();
    const pre = [{ type: 'next' as const }, { type: 'choose' as const, choiceId: 'c1' }];
    const wrong = replay(s, [...pre, { type: 'sequence', order: ['b', 'a', 'c'] }]);
    expect(wrong.sequences[0]).toMatchObject({ correctCount: 1, correct: false });
    expect(wrong.stepId).toBe('o1');
    expect(worstVerdict(wrong)).toBe('acceptable');
    const right = replay(s, [...pre, { type: 'sequence', order: ['a', 'b', 'c'] }]);
    expect(right.sequences[0]?.correct).toBe(true);
    expect(worstVerdict(right)).toBe('best');
    // Incomplete orders are rejected.
    expect(replay(s, [...pre, { type: 'sequence', order: ['a', 'b'] }]).stepId).toBe('q1');
  });
});

describe('red flags', () => {
  const body = 'Hi, our bank has changed. Pay today, or else. Keep this between us please.';
  const flags = [
    { id: 'f1', quote: 'our bank has changed' },
    { id: 'f2', quote: 'Keep this between us' },
  ];
  it('splits a body into segments that join back to the original text', () => {
    const segs = segmentBody(body, flags);
    expect(segs.map((s) => s.text).join('')).toBe(body);
    expect(segs.filter((s) => s.flagId).map((s) => s.text)).toEqual(['our bank has changed', 'Keep this between us']);
    expect(segs.length).toBeGreaterThan(4); // plain text is split too, so flags don't stand out
  });
  it('detects overlapping quotes', () => {
    expect(overlappingFlags(body, [...flags, { id: 'f3', quote: 'bank has' }])).toEqual(['f1/f3']);
    expect(overlappingFlags(body, flags)).toEqual([]);
  });
  it('scores found / total, category matches and false positives', () => {
    const s = basic();
    expect(scoreFlags(s, {})).toEqual({ found: 0, total: 1, categoryMatches: 0, falsePositives: 0 });
    expect(scoreFlags(s, { s1: { f1: 'secret', x0: 'urgent' } })).toEqual({ found: 1, total: 1, categoryMatches: 0, falsePositives: 1 });
    expect(scoreFlags(s, { s1: { f1: 'urgent' } }).categoryMatches).toBe(1);
    expect(scoreFlags(s, {}, ['d1']).total).toBe(0); // only messages on the path count
  });
});
