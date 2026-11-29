import { z } from 'zod';
import { Id, Text, checkUnique } from './common';

export const RESOURCE_GROUPS = ['start', 'check', 'train', 'practise', 'certify', 'report'] as const;
/** Where contextual links appear: scenario debriefs, B2 controls, C tests and report sections. */
export const ResourceContext = z.string().regex(/^(scenario:A\d+|control:[a-zA-Z]+|plus:CEP-0\d|report:[a-z]+)$/, 'context must look like scenario:A1, control:firewalls, plus:CEP-01 or report:scope');

/** NCSC and official resources (SPEC §19.4, content/resources.json). Links only: never fetched at runtime. */
export const ResourcesSchema = z
  .object({
    groups: z.array(z.object({ id: z.enum(RESOURCE_GROUPS), title: Text })).length(RESOURCE_GROUPS.length),
    resources: z
      .array(
        z.object({
          id: Id,
          group: z.enum(RESOURCE_GROUPS),
          title: Text,
          publisher: Text,
          url: z.string().refine((u) => /^https:\/\/[^\s]+$/.test(u) || /^mailto:[^\s@]+@[^\s@]+$/.test(u), 'url must be https:// or mailto:'),
          /** One plain-English line. */
          summary: Text.refine((s) => s.length <= 160, 'keep the summary to one line (160 characters)'),
          /** When the URL was last confirmed to respond (scripts/dev/check-resources.mjs). */
          lastChecked: z.iso.date(),
          contexts: z.array(ResourceContext),
        }),
      )
      .min(1),
  })
  .superRefine((r, ctx) => {
    checkUnique(ctx, r.resources, ['resources'], 'resource');
    checkUnique(ctx, r.groups, ['groups'], 'group');
  });

export type ResourcesFile = z.infer<typeof ResourcesSchema>;
export type Resource = ResourcesFile['resources'][number];
