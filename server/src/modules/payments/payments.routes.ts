import { Router } from 'express';
import * as paymentsController from './payments.controller';

const router = Router();

/**
 * POST /api/payments/webhook
 * Payment webhook endpoint (Placeholder - Stripe not implemented)
 */
router.post('/webhook', paymentsController.handleWebhook);

export default router;
