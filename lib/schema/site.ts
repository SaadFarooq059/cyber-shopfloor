import { z } from 'zod';
import { Text } from './common';

export const SiteSchema = z.object({
  /** Company model selected when the learner hasn't picked one. Falls back to the first model. */
  defaultCompanyId: z.string().optional(),
  disclaimer: z.object({
    text: Text,
    /** Shown instead when the user's own company (SPEC §19) is selected. */
    ownCompanyText: Text,
    /** Set to true once the wording has been reviewed for your deployment (SPEC §11). */
    wordingReviewed: z.boolean(),
  }),
  officialResources: z.array(z.object({ label: Text, publisher: z.enum(['NCSC', 'IASME']), url: z.url() })),
  /** Preset facilitator playlists ("all" = every available scenario, in order). */
  playlists: z
    .array(z.object({ id: z.string().min(1), title: Text, description: Text, scenarioIds: z.union([z.literal('all'), z.array(z.string().min(1)).min(1)]) }))
    .min(1),
  /** The preset used until the trainer picks their own playlist. */
  defaultPlaylist: z.string().min(1),
});

export type Site = z.infer<typeof SiteSchema>;
