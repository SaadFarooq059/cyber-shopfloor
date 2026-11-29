import { z } from 'zod';
import { Text, checkUnique } from './common';
import { LearningAidRefId } from './scenario';

export const LearningAidRefSchema = z.object({
  id: LearningAidRefId,
  module: z.enum(['awareness', 'essentials', 'plus']),
  /** Section number shown on chips, e.g. "02" ("Awareness notes section 02"). */
  section: z.string().regex(/^\d{2}$/),
  title: Text,
  /** A short summary in plain English. */
  summary: Text.max(300),
  keyPoints: z.array(Text.max(80)),
});

export const LearningAidRefsFileSchema = z
  .array(LearningAidRefSchema)
  .min(1)
  .superRefine((refs, ctx) => checkUnique(ctx, refs, [], 'learning aid ref'));

export type LearningAidRef = z.infer<typeof LearningAidRefSchema>;
