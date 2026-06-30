import { z } from 'zod';

export const runMatchingSchema = z.object({
  params: z.object({
    eventId: z.string().cuid(),
  }),
  query: z.object({
    threshold: z.string().optional().transform((val) => (val ? parseFloat(val) : undefined)),
    topN: z.string().optional().transform((val) => (val ? parseInt(val, 10) : undefined)),
  }).optional(),
});

export const getMatchesSchema = z.object({
  params: z.object({
    eventId: z.string().cuid().optional(),
  }).optional(),
  query: z.object({
    includeHidden: z.enum(['true', 'false']).optional().transform((val) => val === 'true'),
  }).optional(),
});

export const hideMatchSchema = z.object({
  params: z.object({
    matchId: z.string().cuid(),
  }),
});

export const unhideMatchSchema = z.object({
  params: z.object({
    matchId: z.string().cuid(),
  }),
});

export type RunMatchingInput = z.infer<typeof runMatchingSchema>;
export type GetMatchesInput = z.infer<typeof getMatchesSchema>;
export type HideMatchInput = z.infer<typeof hideMatchSchema>;
export type UnhideMatchInput = z.infer<typeof unhideMatchSchema>;
