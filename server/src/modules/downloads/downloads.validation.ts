import { z } from 'zod';

export const signedDownloadUrlSchema = z.object({
  params: z.object({
    photoId: z.string().cuid('Invalid photo ID'),
  }),
});

export const createDownloadLinkSchema = z.object({
  params: z.object({
    photoId: z.string().cuid('Invalid photo ID'),
  }),
});

export const downloadPhotoSchema = z.object({
  params: z.object({
    token: z.string().min(1, 'Invalid token'),
  }),
});

export const getOrderDownloadsSchema = z.object({
  params: z.object({
    orderId: z.string().cuid('Invalid order ID'),
  }),
});

export type SignedDownloadUrlInput = z.infer<typeof signedDownloadUrlSchema>['params'];
export type CreateDownloadLinkInput = z.infer<typeof createDownloadLinkSchema>['params'];
export type DownloadPhotoInput = z.infer<typeof downloadPhotoSchema>['params'];
export type GetOrderDownloadsInput = z.infer<typeof getOrderDownloadsSchema>['params'];
