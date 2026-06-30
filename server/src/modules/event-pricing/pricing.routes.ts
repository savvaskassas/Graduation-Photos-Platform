import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { UserRole } from '@prisma/client';
import * as pricingController from './pricing.controller';

const router = Router();

// Update event pricing - photographer only (ownership checked in service)
router.put(
  '/:eventId/pricing',
  authenticate,
  authorize(UserRole.photographer),
  pricingController.updateEventPricing
);

// Get event pricing - public
router.get('/:eventId/pricing', pricingController.getEventPricing);

export default router;
