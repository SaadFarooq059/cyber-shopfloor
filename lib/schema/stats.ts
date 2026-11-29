import { z } from 'zod';
import { Id, Text, checkUnique } from './common';

/** A statistic may only be shown with a named, dated source (CONTRIBUTING.md, content rules). */
export const StatSchema = z.object({
  id: Id,
  value: Text,
  label: Text,
  source: z.object({
    name: Text,
    publisher: Text,
    date: z.string().regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, 'source date must be YYYY, YYYY-MM or YYYY-MM-DD'),
    url: z.url(),
  }),
});

export const StatsFileSchema = z.array(StatSchema).superRefine((s, ctx) => checkUnique(ctx, s, [], 'stat'));

export type Stat = z.infer<typeof StatSchema>;
