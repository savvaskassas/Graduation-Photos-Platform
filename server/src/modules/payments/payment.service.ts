import { Order, OrderStatus, Prisma } from '@prisma/client';
import prisma from '../../lib/prisma';
import { AppError } from '../../utils/errors';

/**
 * Payment Service
 *
 * Stripe-ready abstraction for order settlement. The public surface is a
 * single operation — `markOrderAsPaid` — which is idempotent, transactional,
 * and agnostic to the underlying payment provider.
 *
 *   - Today it is invoked by the fake-payment endpoint (POST /orders/:id/pay)
 *     via `FakePaymentProvider.charge`.
 *   - Tomorrow it will be invoked by the Stripe webhook handler after
 *     `checkout.session.completed`, passing the real `paymentIntentId` and
 *     `checkoutSessionId`.
 *
 * DO NOT put provider-specific logic (Stripe SDK calls, webhook parsing,
 * card validation) in here. This service owns only the state transition
 * PENDING | CHECKOUT_CREATED → PAID.
 */

export interface PaymentSettlement {
  /** Payment provider's intent / charge identifier. For fake payments this is `fake_pi_<uuid>`. */
  paymentIntentId: string;
  /** Optional provider session id (Stripe Checkout session, etc.). */
  checkoutSessionId?: string;
  /** Actual paid timestamp — defaults to server time. */
  paidAt?: Date;
}

class PaymentService {
  /**
   * Transition an order to PAID. Idempotent per order.
   *
   * Validation rules:
   *   - order must exist
   *   - order must belong to the given customer (unless `internal=true`, for webhooks)
   *   - order must be in PENDING or CHECKOUT_CREATED status
   *   - already-PAID orders return the existing row (no-op; safe to retry)
   *   - terminal statuses (FAILED/CANCELLED/REFUNDED) reject with 409
   */
  async markOrderAsPaid(
    orderId: string,
    customerId: string | null,
    settlement: PaymentSettlement,
  ): Promise<Order> {
    return prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId } });

      if (!order) {
        throw new AppError('Order not found', 404);
      }

      // Ownership guard. `customerId=null` is reserved for server-to-server
      // callers (Stripe webhook, admin tools) — never expose that path to HTTP.
      if (customerId !== null && order.customerId !== customerId) {
        throw new AppError('You are not authorized to pay this order', 403);
      }

      // Idempotency — already paid.
      if (order.status === OrderStatus.PAID) {
        return order;
      }

      if (
        order.status !== OrderStatus.PENDING &&
        order.status !== OrderStatus.CHECKOUT_CREATED
      ) {
        throw new AppError(
          `Order cannot be paid from status ${order.status}`,
          409,
        );
      }

      const updateData: Prisma.OrderUpdateInput = {
        status: OrderStatus.PAID,
        paidAt: settlement.paidAt ?? new Date(),
        stripePaymentIntentId: settlement.paymentIntentId,
      };
      if (settlement.checkoutSessionId) {
        updateData.stripeCheckoutSessionId = settlement.checkoutSessionId;
      }

      return tx.order.update({
        where: { id: orderId },
        data: updateData,
      });
    });
  }
}

export const paymentService = new PaymentService();
