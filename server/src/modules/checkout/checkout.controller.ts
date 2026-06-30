import { Response } from 'express';
import { AuthRequest } from '../../types';
import { asyncHandler, AppError } from '../../utils/errors';
import { ordersService } from '../orders/orders.service';
import { cartService } from '../cart/cart.service';

/**
 * POST /api/checkout/session
 *
 * Creates an order from the customer's cart. Today (mock mode) we return
 * only the new orderId — the frontend then calls POST /orders/:id/pay to
 * simulate payment.
 *
 * Stripe swap: when Stripe is enabled, create a Stripe Checkout Session
 * here and return `{ orderId, sessionId, sessionUrl }` so the frontend
 * can `window.location = sessionUrl`. The webhook will mark the order PAID.
 */
export const createCheckoutSession = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const customerId = req.user!.userId;

    const cart = await cartService.getCart(customerId);
    if (!cart || cart.items.length === 0) {
      throw new AppError('Cart is empty', 400);
    }

    const order = await ordersService.createOrderFromCart(customerId);

    res.json({
      success: true,
      data: {
        orderId: order.id,
        // The mock has no hosted checkout URL — keep the field for FE compat.
        sessionUrl: null,
        sessionId: `mock_session_${order.id}`,
      },
    });
  },
);

/**
 * GET /api/checkout/session/:sessionId — mock verification helper.
 * Kept for backwards compat; the frontend's success page now just polls
 * the order directly via GET /api/orders/:id.
 */
export const verifySession = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const customerId = req.user!.userId;
    const { sessionId } = req.params;

    const orderId = sessionId.replace('mock_session_', '');
    const order = await ordersService.getOrder(orderId, customerId);

    res.json({
      success: true,
      data: {
        order,
        orderId: order.id,
        status: order.status,
      },
    });
  },
);
