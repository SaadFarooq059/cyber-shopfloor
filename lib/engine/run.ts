/**
 * Scenario engine (SPEC §6.2, §9). Pure functions, no React.
 *
 * A run is stored as a list of learner actions and everything else is derived by replaying them,
 * so "back" (facilitator ←) is just dropping the last action, and saved progress stays valid
 * if scenario text is edited.
 */
import type { ImpactKey } from '@/lib/schema/common';
import { IMPACT_KEYS } from '@/lib/schema/keys';
import type { Choice, FlagCategory, Scenario, Step } from '@/lib/schema/scenario';

export type Action = { type: 'next' } | { type: 'choose'; choiceId: string } | { type: 'sequence'; order: string[] };

export type Meters = Record<ImpactKey, number>;

export type DecisionRecord = {
  stepId: string;
  prompt: string;
  choiceId: string;
  label: string;
  verdict: Choice['verdict'];
  feedback: string;
  learningAidRef: string;
  effects: Choice['effects'];
};

export type SequenceRecord = {
  stepId: string;
  prompt: string;
  order: string[];
  correctOrder: string[];
  /** Items in the right position. */
  correctCount: number;
  correct: boolean;
  learningAidRef: string;
};

export type RunState = {
  stepId: string;
  /** Step ids visited, in order, ending with the current step. */
  path: string[];
  decisions: DecisionRecord[];
  sequences: SequenceRecord[];
  meters: Meters;
  /** True once an outcome step (or a null `next`) is reached. */
  finished: boolean;
};

export const METER_MAX = 100;

export function emptyMeters(): Meters {
  return { people: 0, production: 0, information: 0, reputation: 0 };
}

export function addEffects(meters: Meters, effects: Partial<Record<ImpactKey, number>>): Meters {
  const out = { ...meters };
  for (const k of IMPACT_KEYS) out[k] = Math.min(METER_MAX, Math.max(0, out[k] + (effects[k] ?? 0)));
  return out;
}

export type MeterLevel = 'Low' | 'Moderate' | 'High' | 'Severe';

/** Text label for a meter value: meters never rely on colour alone (SPEC §9). */
export function meterLevel(value: number): MeterLevel {
  if (value >= 75) return 'Severe';
  if (value >= 50) return 'High';
  if (value >= 25) return 'Moderate';
  return 'Low';
}

export function stepById(scenario: Scenario, id: string): Step | undefined {
  return scenario.steps.find((s) => s.id === id);
}

export function startRun(scenario: Scenario): RunState {
  const start = stepById(scenario, scenario.startStepId);
  return {
    stepId: scenario.startStepId,
    path: [scenario.startStepId],
    decisions: [],
    sequences: [],
    meters: emptyMeters(),
    finished: start?.type === 'outcome',
  };
}

function goTo(scenario: Scenario, state: RunState, next: string | null): RunState {
  if (next === null) return { ...state, finished: true };
  const step = stepById(scenario, next);
  if (!step) return state;
  return { ...state, stepId: next, path: [...state.path, next], finished: step.type === 'outcome' };
}

/** Applies one action. Actions that don't fit the current step are ignored (state returned unchanged). */
export function applyAction(scenario: Scenario, state: RunState, action: Action): RunState {
  if (state.finished) return state;
  const step = stepById(scenario, state.stepId);
  if (!step) return state;

  if (action.type === 'next' && (step.type === 'message' || step.type === 'event')) {
    return goTo(scenario, state, step.next);
  }

  if (action.type === 'choose' && step.type === 'decision') {
    const choice = step.choices.find((c) => c.id === action.choiceId);
    if (!choice) return state;
    const record: DecisionRecord = {
      stepId: step.id,
      prompt: step.prompt,
      choiceId: choice.id,
      label: choice.label,
      verdict: choice.verdict,
      feedback: choice.feedback,
      learningAidRef: choice.learningAidRef,
      effects: choice.effects,
    };
    return goTo(
      scenario,
      { ...state, decisions: [...state.decisions, record], meters: addEffects(state.meters, choice.effects) },
      choice.next,
    );
  }

  if (action.type === 'sequence' && step.type === 'sequence') {
    const valid = new Set(step.items.map((i) => i.id));
    if (action.order.length !== valid.size || !action.order.every((id) => valid.has(id))) return state;
    const correctCount = action.order.filter((id, i) => step.correctOrder[i] === id).length;
    const record: SequenceRecord = {
      stepId: step.id,
      prompt: step.prompt,
      order: [...action.order],
      correctOrder: [...step.correctOrder],
      correctCount,
      correct: correctCount === step.correctOrder.length,
      learningAidRef: step.learningAidRef,
    };
    return goTo(scenario, { ...state, sequences: [...state.sequences, record] }, step.next);
  }

  return state;
}

export function replay(scenario: Scenario, actions: Action[]): RunState {
  return actions.reduce((s, a) => applyAction(scenario, s, a), startRun(scenario));
}

/** Drops the last action that actually changed the run (facilitator "back"). */
export function undo(scenario: Scenario, actions: Action[]): Action[] {
  const effective = effectiveActions(scenario, actions);
  return effective.slice(0, -1);
}

/** The actions that changed state (ignored actions removed). */
export function effectiveActions(scenario: Scenario, actions: Action[]): Action[] {
  const out: Action[] = [];
  let state = startRun(scenario);
  for (const a of actions) {
    const next = applyAction(scenario, state, a);
    if (next !== state) out.push(a);
    state = next;
  }
  return out;
}

export type Verdict = Choice['verdict'];

/** Worst verdict in a run: drives the 3D asset state (risky → compromised, acceptable → at risk, else protected). */
export function worstVerdict(state: RunState): Verdict | null {
  if (state.decisions.length === 0 && state.sequences.length === 0) return null;
  if (state.decisions.some((d) => d.verdict === 'risky')) return 'risky';
  if (state.decisions.some((d) => d.verdict === 'acceptable') || state.sequences.some((s) => !s.correct)) return 'acceptable';
  return 'best';
}

// ---------- Red flags (SPEC §7) ----------

export type FlagTags = Record<string, Record<string, FlagCategory>>; // stepId → segment key → category

/** `tappable` is false for pieces with no words (e.g. a lone ". "), which render as plain text. */
export type Segment = { key: string; text: string; flagId?: string; tappable: boolean };

/**
 * Splits a message body into tappable pieces. Red-flag quotes become their own segment; the text
 * between them is split into clauses at punctuation, so flags look no different from other phrases.
 */
export function segmentBody(body: string, redFlags: { id: string; quote: string }[] = []): Segment[] {
  const spans = redFlags
    .map((f) => ({ id: f.id, start: body.indexOf(f.quote), end: body.indexOf(f.quote) + f.quote.length }))
    .filter((s) => s.start >= 0)
    .sort((a, b) => a.start - b.start);
  const kept: typeof spans = [];
  for (const s of spans) if (!kept.length || s.start >= (kept[kept.length - 1]?.end ?? 0)) kept.push(s);

  const segments: Segment[] = [];
  let plain = 0;
  const pushPlain = (text: string) => {
    // Split after sentence/clause punctuation, keeping the punctuation and following space with the clause.
    for (const part of text.match(/[^,.;:!?]*[,.;:!?]+\s*|[^,.;:!?]+/g) ?? []) {
      if (part.length) segments.push({ key: `x${plain++}`, text: part, tappable: /[\p{L}\p{N}]/u.test(part) });
    }
  };
  let pos = 0;
  for (const s of kept) {
    if (s.start > pos) pushPlain(body.slice(pos, s.start));
    segments.push({ key: s.id, text: body.slice(s.start, s.end), flagId: s.id, tappable: true });
    pos = s.end;
  }
  if (pos < body.length) pushPlain(body.slice(pos));
  return segments;
}

/** Whether red flags in a scenario overlap (content error: each quote must be tappable on its own). */
export function overlappingFlags(body: string, redFlags: { id: string; quote: string }[]): string[] {
  const spans = redFlags.map((f) => ({ id: f.id, start: body.indexOf(f.quote), end: body.indexOf(f.quote) + f.quote.length }));
  const bad: string[] = [];
  spans.forEach((a, i) =>
    spans.slice(i + 1).forEach((b) => {
      if (a.start < b.end && b.start < a.end) bad.push(`${a.id}/${b.id}`);
    }),
  );
  return bad;
}

export type FlagScore = { found: number; total: number; categoryMatches: number; falsePositives: number };

/** Red-flag score. Pass the run's `path` to count only the messages the learner actually saw. */
export function scoreFlags(scenario: Scenario, tags: FlagTags = {}, path?: string[]): FlagScore {
  const score: FlagScore = { found: 0, total: 0, categoryMatches: 0, falsePositives: 0 };
  const seen = path ? new Set(path) : null;
  for (const step of scenario.steps) {
    if (step.type !== 'message' || (seen && !seen.has(step.id))) continue;
    const stepTags = tags[step.id] ?? {};
    const flags = step.redFlags ?? [];
    score.total += flags.length;
    for (const f of flags) {
      const tagged = stepTags[f.id];
      if (tagged) {
        score.found++;
        if (tagged === f.category) score.categoryMatches++;
      }
    }
    const ids = new Set(flags.map((f) => f.id));
    score.falsePositives += Object.keys(stepTags).filter((k) => !ids.has(k)).length;
  }
  return score;
}
