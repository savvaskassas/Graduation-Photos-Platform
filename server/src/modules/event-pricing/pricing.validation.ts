import { z } from 'zod';

export const updatePricingSchema = z.object({
  singlePhotoPrice: z.number().positive('Single photo price must be positive'),
  fivePhotoPackPrice: z.number().positive('Five photo pack price must be positive').optional().nullable(),
  fullGalleryPrice: z.number().positive('Full gallery price must be positive').optional().nullable(),
  currency: z.string().length(3, 'Currency must be 3 characters').optional(),
});

export type UpdatePricingInput = z.infer<typeof updatePricingSchema>;
