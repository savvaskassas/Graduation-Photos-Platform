import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { UserRole } from '@prisma/client';
import * as downloadsController from './downloads.controller';

const router = Router();

/**
 * POST /api/downloads/photo/:photoId/signed-url
 * Generate signed CloudFront URL for original photo download (customer only)
 */
router.post(
  '/photo/:photoId/signed-url',
  authenticate,
  authorize(UserRole.customer),
  downloadsController.generateSignedDownloadUrl
);

/**
 * GET /api/downloads/order/:orderId
 * Get downloadable photos for an order
 */
router.get(
  '/order/:orderId',
  authenticate,
  authorize(UserRole.customer),
  downloadsController.getOrderDownloads
);

/**
 * GET /api/downloads/photo/:photoId/file
 * Stream the original photo through the backend so the browser downloads it.
 */
router.get(
  '/photo/:photoId/file',
  authenticate,
  authorize(UserRole.customer),
  downloadsController.downloadPhotoFile
);

export default router;
