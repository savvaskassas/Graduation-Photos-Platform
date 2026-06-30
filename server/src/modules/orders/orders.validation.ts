import { z } from 'zod';

export const getOrderSchema = z.object({
  params: z.object({
    orderId: z.string().cuid('Invalid order ID'),
  }),
});

export type GetOrderInput = z.infer<typeof getOrderSchema>['params'];
