import { z } from 'zod';

export const addToCartSchema = z.object({
  body: z.object({
    photoId: z.string().cuid('Invalid photo ID').optional(),
    itemType: z.enum(['PHOTO', 'FULL_GALLERY']),
    eventId: z.string().cuid('Invalid event ID'),
  }),
});

export const removeItemSchema = z.object({
  params: z.object({
    itemId: z.string().cuid('Invalid item ID'),
  }),
});

export type AddToCartInput = z.infer<typeof addToCartSchema>['body'];
