import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import * as cartController from './cart.controller';

const router = Router();

// All cart routes require customer authentication
router.use(authenticate);
router.use(authorize('customer'));

/**
 * GET /api/cart
 * Get customer's cart
 */
router.get('/', cartController.getCart);

/**
 * POST /api/cart/items
 * Add item to cart
 */
router.post('/items', cartController.addItem);

/**
 * DELETE /api/cart/items/:itemId
 * Remove item from cart
 */
router.delete('/items/:itemId', cartController.removeItem);

/**
 * DELETE /api/cart/clear
 * Clear cart
 */
router.delete('/clear', cartController.clearCart);

export default router;
