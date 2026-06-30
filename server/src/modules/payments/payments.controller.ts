import { Request, Response } from 'express';

/**
 * Handle payment webhook (Placeholder - Stripe not implemented yet)
 * TODO: Add Stripe webhook handling when ready
 */
export const handleWebhook = async (req: Request, res: Response) => {
  res.json({
    success: true,
    message: 'Webhook endpoint - Stripe not implemented yet',
  });
};
