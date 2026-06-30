import { Response } from 'express';
import { AuthRequest } from '../../types';
import { pricingService } from './pricing.service';
import { updatePricingSchema } from './pricing.validation';
import { asyncHandler } from '../../utils/errors';
import { sendSuccess, sendError } from '../../utils/response';
import { z } from 'zod';

export const updateEventPricing = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    return sendError(res, 'User not authenticated', 401);
  }

  try {
    const validatedData = updatePricingSchema.parse(req.body);
    const updated = await pricingService.updateEventPricing(
      req.params.eventId,
      req.user.userId,
      validatedData
    );

    sendSuccess(res, 'Pricing updated successfully', { event: updated });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return sendError(res, error.errors[0].message, 400);
    }
    throw error;
  }
});

export const getEventPricing = asyncHandler(async (req: AuthRequest, res: Response) => {
  const pricing = await pricingService.getEventPricing(req.params.eventId);
  sendSuccess(res, 'Pricing retrieved successfully', { pricing });
});
