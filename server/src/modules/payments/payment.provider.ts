import { randomUUID } from 'crypto';

/**
 * Payment Provider interface.
 *
 * This is the seam where Stripe will plug in. A real provider will:
 *   - create a Stripe Checkout Session
 *   - return the hosted checkout URL so the frontend can redirect
 *   - verify the payment via webhook before the order is marked PAID
 *
 * The fake provider short-circuits the redirect + webhook: it reports
 * success synchronously. The controller then hands the pretend `paymentIntentId`
 * straight to `paymentService.markOrderAsPaid`.
 */
export interface PaymentChargeResult {
  /** Provider payment intent / charge id. Used to tie the DB order to the provider record. */
  paymentIntentId: string;
  /** Set to true when payment is settled. A real Stripe provider returns false + a redirect URL instead. */
  succeeded: boolean;
  /** Hosted-checkout URL (Stripe) — unused by the fake provider. */
  redirectUrl?: string;
}

export interface PaymentProvider {
  charge(input: {
    orderId: string;
    customerId: string;
    amount: number;
    currency: string;
  }): Promise<PaymentChargeResult>;
}

/**
 * Fake / mock payment provider.
 *
 * Always succeeds instantly. Swap out for a Stripe-backed implementation
 * by replacing the export in `payment.provider.ts` (or adding a factory).
 */
class FakePaymentProvider implements PaymentProvider {
  async charge(input: {
    orderId: string;
    customerId: string;
    amount: number;
    currency: string;
  }): Promise<PaymentChargeResult> {
    // Log so ops can see the mock firing in production logs.
    console.log(
      `[PAYMENT:fake] charge order=${input.orderId} amount=${input.amount} ${input.currency}`,
    );
    return {
      paymentIntentId: `fake_pi_${randomUUID()}`,
      succeeded: true,
    };
  }
}

/**
 * The active provider for this build.
 *
 * To swap to Stripe: implement `StripePaymentProvider implements PaymentProvider`
 * in the same directory and change the export below (or inject from config).
 */
export const paymentProvider: PaymentProvider = new FakePaymentProvider();
