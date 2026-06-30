import { Response } from 'express';
import { AuthRequest } from '../../types';
import { asyncHandler, AppError } from '../../utils/errors';
import { ordersService } from './orders.service';
import { paymentService } from '../payments/payment.service';
import { paymentProvider } from '../payments/payment.provider';

/**
 * GET /api/orders — list orders for the authenticated customer.
 */
export const getOrders = asyncHandler(async (req: AuthRequest, res: Response) => {
  const customerId = req.user!.userId;
  const orders = await ordersService.getCustomerOrders(customerId);
  res.json({ success: true, data: { orders } });
});

/**
 * GET /api/orders/:orderId — fetch one order scoped to the authenticated customer.
 */
export const getOrder = asyncHandler(async (req: AuthRequest, res: Response) => {
  const customerId = req.user!.userId;
  const { orderId } = req.params;
  try {
    const order = await ordersService.getOrder(orderId, customerId);
    res.json({ success: true, data: { order } });
  } catch (err: any) {
    if (err?.message === 'Order not found') {
      throw new AppError('Order not found', 404);
    }
    throw err;
  }
});

/**
 * POST /api/orders — create a PENDING order from the customer's current cart.
 */
export const createOrder = asyncHandler(async (req: AuthRequest, res: Response) => {
  const customerId = req.user!.userId;
  try {
    const order = await ordersService.createOrderFromCart(customerId);
    res.status(201).json({ success: true, data: { order } });
  } catch (err: any) {
    if (err?.message === 'Cart is empty') {
      throw new AppError('Cart is empty', 400);
    }
    throw err;
  }
});

/**
 * POST /api/orders/:orderId/pay — MOCK payment. Transitions order to PAID.
 *
 * Stripe-ready seam: when Stripe lands, the frontend will redirect to the
 * hosted checkout URL and the PAID transition will happen inside the webhook
 * handler. The `paymentService.markOrderAsPaid` call itself stays unchanged.
 */
export const payOrder = asyncHandler(async (req: AuthRequest, res: Response) => {
  const customerId = req.user!.userId;
  const { orderId } = req.params;

  // 1) Verify ownership (throws if order not found for this customer).
  const order = await ordersService.getOrder(orderId, customerId);

  // 2) Charge via the active provider (fake today, Stripe later).
  const charge = await paymentProvider.charge({
    orderId: order.id,
    customerId,
    amount: parseFloat(order.totalPrice.toString()),
    currency: order.currency,
  });

  if (!charge.succeeded) {
    throw new AppError('Payment did not succeed', 402);
  }

  // 3) Settle — idempotent, owns the state transition.
  await paymentService.markOrderAsPaid(orderId, customerId, {
    paymentIntentId: charge.paymentIntentId,
  });

  // Return the full hydrated order.
  const fullOrder = await ordersService.getOrder(orderId, customerId);
  res.json({ success: true, data: { order: fullOrder } });
});
