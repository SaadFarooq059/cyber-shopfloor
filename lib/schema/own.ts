import { z } from 'zod';
import { ASSET_CATEGORIES, ROLE_KEYS, SUPPLIER_KINDS, ZONE_TYPES, AssetCategory, ControlKey, Id, Text, checkUnique } from './common';
import { DATA_TYPES, SUPPLIER_ACCESS } from './keys';
import { FixOptionSchema } from './company';

/** One label for every key in the list, no more, no less. */
// No commas: labels become Excel dropdown lists, where a comma separates the options.
const Label = Text.refine((v) => !v.includes(','), 'labels are used in spreadsheet dropdowns, so they cannot contain commas');
const labelsFor = <T extends readonly string[]>(keys: T) => z.object(Object.fromEntries(keys.map((k) => [k, Label])) as { [K in T[number]]: typeof Label }).strict();

/** Fix options for a generated finding: 2–3, exactly one "best" (same rule as company findings). */
const Fixes = z
  .array(FixOptionSchema.omit({ id: true }))
  .min(2)
  .max(3)
  .refine((list) => list.filter((f) => f.verdict === 'best').length === 1, 'needs exactly one "best" fix');

/**
 * "Your own company" wording and readiness questions (SPEC §19, content/own.json). A "No" answer turns into a
 * Module B finding with these fix options; "Not sure" into a "check this" finding.
 */
export const OwnContentSchema = z
  .object({
    intro: z.object({ title: Text, paragraphs: z.array(Text).min(1) }),
    privacyNote: Text,
    namesHint: Text,
    notCertification: Text,
    answers: z.object({ yes: Label, no: Label, unsure: Label }),
    /** Plain-English labels for the form's dropdowns and the spreadsheet template (either label or key is accepted). */
    labels: z.object({
      zoneTypes: labelsFor(ZONE_TYPES),
      categories: labelsFor(ASSET_CATEGORIES),
      roles: labelsFor(ROLE_KEYS),
      supplierKinds: labelsFor(SUPPLIER_KINDS),
      access: labelsFor(SUPPLIER_ACCESS),
      dataTypes: labelsFor(DATA_TYPES),
    }),
    questions: z
      .array(
        z.object({
          id: Id,
          appliesTo: z.array(AssetCategory).min(1),
          text: Text,
          /** Column heading in the spreadsheet template. */
          short: Text,
          hint: Text,
          control: ControlKey,
          severity: z.enum(['high', 'medium', 'low']),
          /** Topics where a gap is an automatic fail in the real assessment (listed first in reports). */
          autoFail: z.boolean(),
          evidence: Text,
          no: z.object({ title: Text, detail: Text }),
          fixes: Fixes,
        }),
      )
      .min(1),
    unsure: z.object({ titlePrefix: Text, detail: Text, fixes: Fixes }),
  })
  .superRefine((c, ctx) => checkUnique(ctx, c.questions, ['questions'], 'question'));

export type OwnContent = z.infer<typeof OwnContentSchema>;
export type ReadinessQuestion = OwnContent['questions'][number];
