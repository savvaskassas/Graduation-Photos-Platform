import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import * as ordersController from './orders.controller';

const router = Router();

// All order routes require customer authentication
router.use(authenticate);
router.use(authorize('customer'));

/**
 * GET /api/orders
 * Get all orders for customer
 */
router.get('/', ordersController.getOrders);

/**
 * POST /api/orders
 * Create a new order from the current cart (PENDING).
 */
router.post('/', ordersController.createOrder);

/**
 * GET /api/orders/:orderId
 * Get single order
 */
router.get('/:orderId', ordersController.getOrder);

/**
 * POST /api/orders/:orderId/pay
 * Mock payment — transitions the order to PAID.
 * Stripe-ready: swap the provider in `payment.provider.ts`.
 */
router.post('/:orderId/pay', ordersController.payOrder);

export default router;
