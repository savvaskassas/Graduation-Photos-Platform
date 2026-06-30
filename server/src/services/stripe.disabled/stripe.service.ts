import Stripe from 'stripe';
import { config } from '../../config';

const stripe = new Stripe(config.stripe.secretKey, {
  apiVersion: '2024-12-18.acacia',
});

export class StripeService {
  /**
   * Create checkout session
   */
  async createCheckoutSession(
    orderId: string,
    customerId: string,
    lineItems: Array<{
      name: string;
      amount: number;
      quantity: number;
    }>,
    currency: string
  ) {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: lineItems.map((item) => ({
        price_data: {
          currency: currency.toLowerCase(),
          product_data: {
            name: item.name,
          },
          unit_amount: Math.round(item.amount * 100), // Convert to cents
        },
        quantity: item.quantity,
      })),
      mode: 'payment',
      success_url: `${config.stripe.successUrl}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: config.stripe.cancelUrl,
      client_reference_id: orderId,
      customer_email: undefined, // Can add customer email if available
      metadata: {
        orderId,
        customerId,
      },
    });

    return session;
  }

  /**
   * Verify webhook signature
   */
  verifyWebhookSignature(payload: string | Buffer, signature: string): Stripe.Event {
    return stripe.webhooks.constructEvent(
      payload,
      signature,
      config.stripe.webhookSecret
    );
  }

  /**
   * Retrieve session
   */
  async retrieveSession(sessionId: string) {
    return await stripe.checkout.sessions.retrieve(sessionId);
  }
}

export const stripeService = new StripeService();
