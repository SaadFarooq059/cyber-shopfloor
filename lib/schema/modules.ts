import { z } from 'zod';
import { Id, Text, checkUnique } from './common';
import { LearningAidRefId } from './scenario';

/** Module B text and options (SPEC §8). Content is data: components never hard-code it. */
export const EssentialsSchema = z.object({
  /**
   * Default readiness budget as a share of the total cost of every "best" fix in the selected company,
   * rounded down (0.8 → Yorvale: 80% of 21 = 16). A company's own readinessBudget overrides it.
   */
  defaultBudgetShareOfBest: z.number().gt(0).max(1),
  intro: z.object({ title: Text, paragraphs: z.array(Text).min(1) }),
  scope: z.object({ intro: Text, teachingPoint: Text }),
  controls: z.object({
    intro: Text,
    teachingPoints: z.array(Text),
    labels: z.object({
      firewalls: Text,
      secureConfiguration: Text,
      securityUpdates: Text,
      userAccessControl: Text,
      malwareProtection: Text,
    }),
  }),
  questionnaire: z.object({
    intro: Text,
    evidenceOptions: z
      .array(
        z.object({
          id: Id,
          label: Text,
          strength: z.enum(['strong', 'weak']),
          feedback: Text,
        }),
      )
      .min(2)
      .superRefine((o, ctx) => checkUnique(ctx, o, [], 'evidence option')),
    sections: z
      .array(
        z.object({
          id: Id,
          title: Text,
          description: Text,
          requiresBoardLevel: z.boolean(),
          /** Evidence that suits this section best. */
          goodEvidence: z.array(Id).min(1),
          boardLevelFeedback: Text.optional(),
        }),
      )
      .length(4)
      .superRefine((s, ctx) => checkUnique(ctx, s, [], 'questionnaire section')),
  }),
});

/**
 * Action sheet prompts (AW-06, CE-05). `{asset}`, `{rationale}`, `{finding}` are filled in from the
 * learner's own results; everything else is shown as written.
 */
export const ActionSheetsSchema = z.object({
  awareness: z.object({
    title: Text,
    intro: Text,
    /** Suggested behaviour keyed by the learning aid section where the learner did least well. */
    behaviourByRef: z.record(LearningAidRefId, Text),
    defaultBehaviour: Text,
    processSuggestion: Text,
    questionSuggestion: Text,
    reportingRouteHint: Text,
  }),
  essentials: z.object({
    title: Text,
    intro: Text,
    confirmedFactTemplate: Text,
    gapFindingTemplate: Text,
    gapScopeTemplate: Text,
    questionTemplate: Text,
    defaultQuestion: Text,
    targetDays: z.number().int().positive(),
  }),
});

export type Essentials = z.infer<typeof EssentialsSchema>;
export type ActionSheets = z.infer<typeof ActionSheetsSchema>;

// ---------- Module C: Cyber Essentials Plus (SPEC §17) ----------

const PlusTestId = z.enum(['CEP-01', 'CEP-02', 'CEP-03', 'CEP-04', 'CEP-05']);
const PlusRef = z.string().regex(/^CEP-\d{2}$/, 'Module C refs look like CEP-01');

const RetestOptionSchema = z.object({
  id: z.string().min(1),
  label: Text,
  cost: z.number().int().min(0),
  verdict: z.enum(['best', 'sampleOnly', 'ineffective']),
  feedback: Text,
});

export const PlusContentSchema = z
  .object({
    intro: z.object({ title: Text, paragraphs: z.array(Text).min(1), keyPoints: z.array(Text).min(3) }),
    prepare: z.object({
      intro: Text,
      checklist: z.object({ certificate: Text, scope: Text, devices: Text, accounts: Text }),
      questions: z
        .array(
          z.object({
            id: z.string().min(1),
            prompt: Text,
            ref: PlusRef,
            choices: z
              .array(z.object({ id: z.string().min(1), label: Text, verdict: z.enum(['best', 'acceptable', 'risky']), feedback: Text }))
              .min(2)
              .max(4),
          }),
        )
        .min(2),
    }),
    /** How the assessor's sample is drawn: per group of devices (type and operating system), sized by this table. */
    sampling: z.object({
      table: z.array(z.object({ upTo: z.number().int().positive(), sample: z.number().int().positive() })).min(1),
      assumption: Text,
      weaknessNote: Text,
    }),
    assessment: z.object({ intro: Text, sampleNote: Text }),
    tests: z.record(PlusTestId, z.object({ title: Text, assessorDoes: Text, youDecide: Text, rule: Text, ref: PlusRef })),
    retest: z.object({
      intro: Text,
      rules: z.array(Text).min(2),
      budgetLabel: Text,
      options: z.record(PlusTestId, z.array(RetestOptionSchema).min(2).max(4)),
      awarded: Text,
      notAwarded: Text,
      certificateLost: Text,
    }),
    sheet: z.object({ title: Text, intro: Text, noteLabel: Text, noteSuggestion: Text, targetDays: z.number().int().positive() }),
    /** The end-of-assessment results report. */
    report: z.object({
      title: Text,
      intro: Text,
      disclaimer: Text,
      hiddenIntro: Text,
      planIntro: Text,
      severity: z.object({ autoFail: Text, high: Text, medium: Text }).strict(),
      targetDays: z.object({ autoFail: z.number().int().positive(), high: z.number().int().positive(), medium: z.number().int().positive() }).strict(),
    }),
  })
  .superRefine((p, ctx) => {
    for (const t of PlusTestId.options) {
      if (!p.tests[t]) ctx.addIssue({ code: 'custom', path: ['tests', t], message: `missing test ${t}` });
      const opts = p.retest.options[t];
      if (!opts) ctx.addIssue({ code: 'custom', path: ['retest', 'options', t], message: `missing retest options for ${t}` });
      else if (opts.filter((o) => o.verdict === 'best').length !== 1) ctx.addIssue({ code: 'custom', path: ['retest', 'options', t], message: 'needs exactly one "best" option' });
    }
    p.prepare.questions.forEach((q, i) => {
      if (q.choices.filter((c) => c.verdict === 'best').length !== 1) ctx.addIssue({ code: 'custom', path: ['prepare', 'questions', i], message: 'needs exactly one "best" choice' });
    });
  });

export type PlusContent = z.infer<typeof PlusContentSchema>;
