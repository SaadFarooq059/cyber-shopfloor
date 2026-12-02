import { z } from 'zod';
import { ASSET_CATEGORIES, AssetCategory, ControlKey, Id, Text, CONTROL_KEYS } from './common';
import { ADVISER_CATEGORIES, CE_LEVELS, CLOUD_SERVICE_TYPES } from './keys';

export const CeLevel = z.enum(CE_LEVELS);
export const CloudServiceType = z.enum(CLOUD_SERVICE_TYPES);
/** Who implements a control for a cloud service (NCSC Requirements for IT Infrastructure v3.3, Table 1). */
export const RESPONSIBILITY = ['applicant', 'both', 'provider', 'providerSometimes'] as const;
const Who = z.enum(RESPONSIBILITY);

/** Words that may appear in braces in the rule wording (filled in per asset). */
export const CE_TOKENS = ['This', 'this', 'noun', 'supplier', 'provider', 'type'] as const;
const Sentence = Text.superRefine((s, ctx) => {
  for (const m of s.matchAll(/\{([^}]*)\}/g)) if (!(CE_TOKENS as readonly string[]).includes(m[1]!)) ctx.addIssue({ code: 'custom', message: `unknown token {${m[1]}} (use ${CE_TOKENS.map((t) => `{${t}}`).join(', ')})` });
});
const Check = Sentence.refine((s) => s.length <= 110, 'keep each thing to check short (110 characters)');

/** Per-asset override in company JSON (asset.ce): the cloud service type, and any control answered differently. */
export const AssetCeSchema = z
  .object({
    serviceType: CloudServiceType.optional(),
    controls: z.partialRecord(ControlKey, z.object({ level: CeLevel.optional(), why: Sentence.optional(), checks: z.array(Check).min(1).max(3).optional() }).strict()).optional(),
  })
  .strict();

const Rule = z.object({
  level: CeLevel,
  why: Sentence,
  checks: z.array(Check).min(1).max(3),
  /** Rows of the built-in Danzell readiness sheet (content/danzell.json → checks) this answer relates to. */
  sheet: z.array(Id),
  who: Who.optional(),
});
const controlsOf = <T extends z.ZodType>(v: T) => z.object(Object.fromEntries(CONTROL_KEYS.map((k) => [k, v])) as Record<(typeof CONTROL_KEYS)[number], T>).strict();

const adviser = (c: string) => (ADVISER_CATEGORIES as readonly string[]).includes(c);

/**
 * Which Cyber Essentials controls apply to each asset (content/ce-applicability.json): our own wording, by asset
 * category, adjusted by the asset's attributes. A guide, not certification advice.
 */
export const CeApplicabilitySchema = z
  .object({
    title: Text,
    note: Text,
    outOfScope: z.object({ title: Text, text: Text, machines: Text }),
    levels: z.object({ applies: Text, partly: Text, notApplicable: Text, check: Text }).strict(),
    statuses: z.object({ met: Text, gap: Text, notChecked: Text }).strict(),
    responsibility: z.object({ title: Text, applicant: Text, both: Text, provider: Text, providerSometimes: Text }).strict(),
    /** Shown on every cloud service. */
    cloudNote: Text,
    controls: z
      .array(z.object({ id: ControlKey, label: Text, short: z.string().regex(/^[A-Z]{2}$/), danzell: z.string().regex(/^A\d$/), resources: z.array(Id).min(1) }))
      .length(CONTROL_KEYS.length),
    nouns: z.array(z.object({ match: z.string().min(1), noun: Text })),
    categoryNouns: z.object(Object.fromEntries(ASSET_CATEGORIES.map((c) => [c, Text])) as Record<(typeof ASSET_CATEGORIES)[number], typeof Text>).strict(),
    serviceTypes: z.object(Object.fromEntries(CLOUD_SERVICE_TYPES.map((t) => [t, z.object({ label: Text, who: Text })])) as Record<(typeof CLOUD_SERVICE_TYPES)[number], z.ZodObject<{ label: typeof Text; who: typeof Text }>>).strict(),
    categories: z.object(Object.fromEntries(ASSET_CATEGORIES.map((c) => [c, z.object({ summary: Text, controls: controlsOf(Rule) })])) as Record<(typeof ASSET_CATEGORIES)[number], z.ZodObject<{ summary: typeof Text; controls: ReturnType<typeof controlsOf<typeof Rule>> }>>).strict(),
    adjustments: z.array(
      z.object({
        id: Id,
        when: z
          .object({
            categories: z.array(AssetCategory).min(1).optional(),
            internetConnected: z.boolean().optional(),
            /** A supplier with remote support access is linked to the asset. */
            remoteSupplier: z.boolean().optional(),
            serviceType: z.array(CloudServiceType).min(1).optional(),
          })
          .strict(),
        controls: z.partialRecord(ControlKey, z.object({ level: CeLevel.optional(), why: Sentence.optional(), checks: z.array(Check).min(1).max(3).optional(), addChecks: z.array(Check).min(1).optional(), who: Who.optional() }).strict()),
      }),
    ),
  })
  .superRefine((c, ctx) => {
    CONTROL_KEYS.forEach((k) => {
      if (!c.controls.some((x) => x.id === k)) ctx.addIssue({ code: 'custom', path: ['controls'], message: `no entry for control "${k}"` });
    });
    c.nouns.forEach((n, i) => {
      try {
        new RegExp(n.match, 'i');
      } catch {
        ctx.addIssue({ code: 'custom', path: ['nouns', i, 'match'], message: 'not a valid pattern' });
      }
    });
    // Machines and sensors never get a definitive answer.
    for (const cat of ADVISER_CATEGORIES)
      for (const k of CONTROL_KEYS)
        if (c.categories[cat].controls[k].level !== 'check') ctx.addIssue({ code: 'custom', path: ['categories', cat, 'controls', k, 'level'], message: `${cat} must be "check" (scope first, never a definitive answer)` });
    c.adjustments.forEach((a, i) => {
      const cats = a.when.categories ?? ASSET_CATEGORIES;
      if (cats.some(adviser))
        for (const [k, v] of Object.entries(a.controls)) if (v?.level && v.level !== 'check') ctx.addIssue({ code: 'custom', path: ['adjustments', i, 'controls', k, 'level'], message: 'an adjustment that can match OT or IoT must not give a definitive level' });
    });
  });

export type CeApplicability = z.infer<typeof CeApplicabilitySchema>;
export type AssetCe = z.infer<typeof AssetCeSchema>;
