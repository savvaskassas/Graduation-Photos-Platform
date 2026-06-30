import { z } from 'zod';

export const eventIdSchema = z.object({
  eventId: z.string().cuid(),
});

export const scanEventSchema = z.object({
  eventId: z.string().cuid(),
});
