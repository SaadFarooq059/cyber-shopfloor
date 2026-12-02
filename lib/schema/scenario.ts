import { z } from 'zod';
import { AssetCategory, Id, ImpactKey, RoleKey, SupplierKind, Text, ZoneType, checkUnique } from './common';
import { FxList } from './fx';
import { TRACKS } from './keys';

export const FlagCategory = z.enum(['unexpected', 'urgent', 'unusual', 'secret']);
export type FlagCategory = z.infer<typeof FlagCategory>;

/** A learning aid reference such as AW-02 or CE-03-SU. Checked against learning-aid-refs.json by validate:content. */
export const LearningAidRefId = z.string().regex(/^(AW|CE|CEP)-\d{2}[a-z]?(-[A-Z]{2})?$/, 'learning aid ref must look like AW-02, AW-04a, CE-03-SU or CEP-01');

const Damage = z.number().min(0).max(40);

export const RedFlagSchema = z.object({
  id: Id,
  quote: Text,
  category: FlagCategory,
  explanation: Text,
});

export const ChoiceSchema = z.object({
  id: Id,
  label: Text,
  next: Id.nullable(),
  verdict: z.enum(['best', 'acceptable', 'risky']),
  /** 0–40 damage added to each meter. */
  effects: z.partialRecord(ImpactKey, Damage),
  feedback: Text,
  learningAidRef: LearningAidRefId,
  /** What the 3D factory shows when this choice is made (lib/schema/fx.ts). */
  fx: FxList,
});

const MessageStep = z
  .object({
    id: Id,
    type: z.literal('message'),
    channel: z.enum(['email', 'phone', 'sms', 'chat', 'inPerson', 'letter']),
    from: Text,
    subject: Text.optional(),
    body: Text,
    redFlags: z.array(RedFlagSchema).optional(),
    next: Id,
    fx: FxList,
  })
  .superRefine((s, ctx) => {
    if (!s.redFlags) return;
    checkUnique(ctx, s.redFlags, ['redFlags'], 'red flag');
    s.redFlags.forEach((f, i) => {
      if (!s.body.includes(f.quote)) {
        ctx.addIssue({ code: 'custom', path: ['redFlags', i, 'quote'], message: `red flag quote "${f.quote}" is not an exact substring of the message body` });
      }
    });
  });

const EventStep = z.object({
  id: Id,
  type: z.literal('event'),
  channel: z.enum(['machineHmi', 'screen', 'observation']),
  title: Text,
  body: Text,
  next: Id,
  fx: FxList,
});

const DecisionStep = z
  .object({
    id: Id,
    type: z.literal('decision'),
    prompt: Text,
    choices: z.array(ChoiceSchema).min(2).max(4), // facilitator keys 1–4
    fx: FxList,
  })
  .superRefine((s, ctx) => checkUnique(ctx, s.choices, ['choices'], 'choice'));

const SequenceStep = z
  .object({
    id: Id,
    type: z.literal('sequence'),
    prompt: Text,
    items: z.array(z.object({ id: Id, label: Text })).min(2),
    correctOrder: z.array(Id),
    learningAidRef: LearningAidRefId,
    next: Id.nullable(),
    fx: FxList,
  })
  .superRefine((s, ctx) => {
    checkUnique(ctx, s.items, ['items'], 'sequence item');
    const items = s.items.map((i) => i.id).sort();
    const order = [...s.correctOrder].sort();
    if (items.length !== order.length || items.some((id, i) => id !== order[i])) {
      ctx.addIssue({ code: 'custom', path: ['correctOrder'], message: 'correctOrder must list every item id exactly once' });
    }
  });

const OutcomeStep = z.object({
  id: Id,
  type: z.literal('outcome'),
  title: Text,
  body: Text,
  fx: FxList,
});

export const StepSchema = z.discriminatedUnion('type', [MessageStep, EventStep, DecisionStep, SequenceStep, OutcomeStep]);
export type Step = z.infer<typeof StepSchema>;
export type Choice = z.infer<typeof ChoiceSchema>;

/** The step ids a step can lead to (null = scenario ends). */
export function nextIds(step: Step): (string | null)[] {
  switch (step.type) {
    case 'decision':
      return step.choices.map((c) => c.next);
    case 'outcome':
      return [];
    default:
      return [step.next];
  }
}

export const Track = z.enum(TRACKS);
export type Track = z.infer<typeof Track>;

export const ScenarioSchema = z
  .object({
    id: Id,
    module: z.literal('awareness'),
    title: Text,
    summary: Text,
    track: Track,
    /**
     * Set when the scenario goes beyond the workshop handouts: what it adds. Its learningAidRefs still name the nearest
     * aid; this note is listed in CONTENT_REVIEW.md for subject-matter review.
     */
    beyondHandout: Text.optional(),
    roles: z.array(RoleKey).min(1),
    zoneType: ZoneType,
    /** Each Awareness scenario must run in under 5 minutes in facilitator mode (SPEC §2). */
    estimatedMinutes: z.number().positive().max(5),
    requires: z.object({
      zoneTypes: z.array(ZoneType).optional(),
      supplierKinds: z.array(SupplierKind).optional(),
      roles: z.array(RoleKey).optional(),
      assetCategories: z.array(AssetCategory).optional(),
    }),
    learningAidRefs: z.array(LearningAidRefId).min(1),
    /**
     * Which assets the 3D factory marks after a run (SPEC §16): red = compromised (a risky choice),
     * orange = at risk (best not reached), green = protected. Default: every asset in the scenario's zone.
     */
    affects: z.array(z.object({ zoneType: ZoneType, categories: z.array(AssetCategory).min(1) })).optional(),
    startStepId: Id,
    steps: z.array(StepSchema).min(3),
  })
  .superRefine((sc, ctx) => {
    checkUnique(ctx, sc.steps, ['steps'], 'step');
    const byId = new Map(sc.steps.map((s) => [s.id, s]));
    const bad = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });

    if (!byId.has(sc.startStepId)) bad(['startStepId'], `unknown start step "${sc.startStepId}"`);

    sc.steps.forEach((s, i) =>
      nextIds(s).forEach((n) => {
        if (n !== null && !byId.has(n)) bad(['steps', i], `step "${s.id}" points to unknown step "${n}"`);
      }),
    );

    // Every step reachable from the start; no loops (scenarios must finish).
    const reached = new Set<string>();
    const onPath = new Set<string>();
    const visit = (id: string): void => {
      if (onPath.has(id)) {
        bad(['steps'], `steps loop back to "${id}"; scenarios must always reach an end`);
        return;
      }
      if (reached.has(id)) return;
      const step = byId.get(id);
      if (!step) return;
      reached.add(id);
      onPath.add(id);
      nextIds(step).forEach((n) => n !== null && visit(n));
      onPath.delete(id);
    };
    visit(sc.startStepId);
    sc.steps.forEach((s, i) => {
      if (byId.has(sc.startStepId) && !reached.has(s.id)) bad(['steps', i], `step "${s.id}" cannot be reached from the start`);
    });

    const hasFullDecision = sc.steps.some(
      (s) =>
        s.type === 'decision' &&
        (['best', 'acceptable', 'risky'] as const).every((v) => s.choices.some((c) => c.verdict === v)),
    );
    if (!hasFullDecision) bad(['steps'], 'needs at least one decision with a best, an acceptable and a risky choice');
    if (!sc.steps.some((s) => s.type === 'outcome')) bad(['steps'], 'needs at least one outcome step');
  });

export type Scenario = z.infer<typeof ScenarioSchema>;
