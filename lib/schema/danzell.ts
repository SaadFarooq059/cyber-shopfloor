import { z } from 'zod';
import { ControlKey, Id, Text, checkUnique } from './common';

export const DANZELL_SECTIONS = ['organisation', 'scope', 'insurance', 'firewalls', 'secureConfiguration', 'securityUpdates', 'userAccessControl', 'malwareProtection'] as const;
const SectionId = z.enum(DANZELL_SECTIONS);
const Url = z.url({ protocol: /^https$/ });

/**
 * Danzell readiness (SPEC §19.3, content/danzell.json): section names, how questions are matched to sections,
 * evidence to gather and automatic-fail topics. Never the IASME question text: users upload the official file.
 */
export const DanzellContentSchema = z
  .object({
    intro: z.object({ title: Text, paragraphs: z.array(Text).min(1), previewUrl: Url, requirementsUrl: Url }),
    notCertification: Text,
    statusLabels: z.object({ ready: Text, gap: Text, check: Text, notAssessed: Text }),
    sections: z
      .array(
        z.object({
          id: SectionId,
          title: Text,
          /** Question number prefixes (e.g. "A4"); check against the downloaded file. */
          prefixes: z.array(z.string().regex(/^[A-Za-z]*\d+$/)).min(1),
          /** Section heading text in the file (lower case), used when headings are present. */
          headings: z.array(Text).min(1),
          /** Lower-case words that suggest a question belongs here (last resort). */
          keywords: z.array(Text).min(1),
          evidence: Text,
          control: ControlKey.optional(),
          /** false for information-only sections (e.g. Insurance): shown as "not assessed", never as a gap. */
          assessed: z.boolean().default(true),
          /** Why a section is not assessed, or anything else to say about it. */
          note: Text.optional(),
        }),
      )
      .length(DANZELL_SECTIONS.length),
    autoFailTopics: z
      .array(
        z.object({
          id: Id,
          label: Text,
          section: SectionId,
          /** Lower case; the question must contain at least one of these… */
          keywords: z.array(Text).min(1),
          /** …and, if given, at least one of these too (e.g. "cloud" for MFA on cloud services). */
          alsoAny: z.array(Text).min(1).optional(),
          /** Where the April 2026 booklet puts it (e.g. "A6.4"). Only breaks ties between topics; matching is by section and keywords. */
          expectedRefs: z.array(z.string().regex(/^[A-Za-z]*\d+(\.\d+)*$/)).optional(),
          why: Text,
        }),
      )
      .min(1),
    /** The built-in readiness sheet: our own plain-English checks, by section (never IASME question text). */
    sheet: z.object({
      title: Text,
      intro: Text,
      /** Shown at the top: automatic-fail and must-meet requirements. */
      flags: z.array(z.object({ kind: z.enum(['autoFail', 'mustMeet']), section: SectionId, text: Text })).min(1),
    }),
    checks: z
      .array(
        z
          .object({
            id: Id,
            section: SectionId,
            text: Text,
            evidence: Text,
            /** One of the automatic-fail topics above. */
            autoFail: Id.optional(),
            /** A requirement that must be met (e.g. supported software), short of an automatic fail. */
            mustMeet: z.boolean().optional(),
            /**
             * How the suggested status is worked out: from Module B findings (by control and words in the finding;
             * for your own company, by readiness question), from the scope decisions, from the board-level person,
             * or not at all ("needs checking").
             */
            prefill: z.discriminatedUnion('kind', [
              z.object({ kind: z.literal('manual') }),
              z.object({ kind: z.literal('board') }),
              z.object({ kind: z.literal('scope'), category: z.enum(['Cloud', 'OT']).optional() }),
              z.object({ kind: z.literal('findings'), control: ControlKey.optional(), match: z.string().min(1), question: Id.optional() }),
            ]),
          })
          .strict(),
      )
      .min(8),
  })
  .superRefine((c, ctx) => {
    checkUnique(ctx, c.sections, ['sections'], 'section');
    checkUnique(ctx, c.checks, ['checks'], 'check');
    c.checks.forEach((k, i) => {
      if (k.autoFail && !c.autoFailTopics.some((t) => t.id === k.autoFail)) ctx.addIssue({ code: 'custom', path: ['checks', i, 'autoFail'], message: `unknown automatic-fail topic "${k.autoFail}"` });
      if (k.prefill.kind === 'findings') {
        try {
          new RegExp(k.prefill.match, 'i');
        } catch {
          ctx.addIssue({ code: 'custom', path: ['checks', i, 'prefill', 'match'], message: 'not a valid pattern' });
        }
      }
    });
    for (const s of DANZELL_SECTIONS) if (!c.checks.some((k) => k.section === s)) ctx.addIssue({ code: 'custom', path: ['checks'], message: `no check for section "${s}"` });
    c.autoFailTopics.forEach((t, i) => {
      if (c.sections.find((s) => s.id === t.section)?.assessed === false)
        ctx.addIssue({ code: 'custom', path: ['autoFailTopics', i, 'section'], message: `automatic-fail topic "${t.id}" is in a section that is not assessed` });
    });
  });

export type DanzellContent = z.infer<typeof DanzellContentSchema>;
export type DanzellSectionId = (typeof DANZELL_SECTIONS)[number];
