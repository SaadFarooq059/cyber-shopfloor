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
  })
  .superRefine((c, ctx) => {
    checkUnique(ctx, c.sections, ['sections'], 'section');
    c.autoFailTopics.forEach((t, i) => {
      if (c.sections.find((s) => s.id === t.section)?.assessed === false)
        ctx.addIssue({ code: 'custom', path: ['autoFailTopics', i, 'section'], message: `automatic-fail topic "${t.id}" is in a section that is not assessed` });
    });
  });

export type DanzellContent = z.infer<typeof DanzellContentSchema>;
export type DanzellSectionId = (typeof DANZELL_SECTIONS)[number];
