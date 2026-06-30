import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import * as checkoutController from './checkout.controller';

const router = Router();

// All checkout routes require customer authentication
router.use(authenticate);
router.use(authorize('customer'));

/**
 * POST /api/checkout/session
 * Create checkout session
 */
router.post('/session', checkoutController.createCheckoutSession);

/**
 * GET /api/checkout/session/:sessionId
 * Verify checkout session
 */
router.get('/session/:sessionId', checkoutController.verifySession);

export default router;
