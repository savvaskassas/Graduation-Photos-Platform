import { Request, Response } from 'express';
import { downloadsService } from './downloads.service';
import { photoDownloadAuthorizationService } from '../../services/authorization/photo-download-authorization.service';
import { AuthRequest } from '../../types';
import { signedDownloadUrlSchema, getOrderDownloadsSchema } from './downloads.validation';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { config } from '../../config';

const prisma = new PrismaClient();
const s3Client = new S3Client({ region: config.aws.region });

/**
 * Generate signed download URL for photo
 * Returns CloudFront signed URL that expires after configured time
 */
export const generateSignedDownloadUrl = async (req: AuthRequest, res: Response) => {
  try {
    // Validate request
    const { photoId } = signedDownloadUrlSchema.parse({ params: req.params }).params;
    const customerId = req.user!.userId;

    // Get detailed access information for better error messages
    const accessDetails = await photoDownloadAuthorizationService.getPhotoAccessDetails(customerId, photoId);

    if (!accessDetails.hasAccess) {
      const errorMessages = {
        no_purchase: 'You have not purchased this photo. Please complete your purchase first.',
        unpaid_order: 'Your order is not yet paid. Please complete payment to download.',
        photo_not_in_event: 'This photo does not belong to the event you purchased.',
        photo_not_purchased: 'This specific photo was not included in your purchase.',
      };

      return res.status(403).json({
        success: false,
        message: errorMessages[accessDetails.reason!] || 'You do not have access to this photo',
        reason: accessDetails.reason,
      });
    }

    // Generate signed URL (authorization already checked above)
    const result = await downloadsService.generateSignedDownloadUrl(customerId, photoId);

    res.json({
      success: true,
      data: {
        signedUrl: result.downloadUrl,
        expiresAt: result.expiresAt,
        expiresIn: result.expiresIn,
      },
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: error.errors[0].message,
      });
    }

    res.status(403).json({
      success: false,
      message: error.message || 'Failed to generate download URL',
    });
  }
};

/**
 * Get downloadable photos for an order
 */
export const getOrderDownloads = async (req: AuthRequest, res: Response) => {
  try {
    // Validate request
    const { orderId } = getOrderDownloadsSchema.parse({ params: req.params }).params;
    const customerId = req.user!.userId;

    const photos = await downloadsService.getOrderDownloads(customerId, orderId);

    res.json({
      success: true,
      data: { photos },
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: error.errors[0].message,
      });
    }

    res.status(404).json({
      success: false,
      message: error.message || 'Failed to get order downloads',
    });
  }
};

/**
 * Stream an original photo through the backend with Content-Disposition: attachment
 * so the browser actually downloads the file instead of displaying it inline.
 * Authorization is enforced the same way as the signed-url endpoint.
 */
export const downloadPhotoFile = async (req: AuthRequest, res: Response) => {
  try {
    const { photoId } = signedDownloadUrlSchema.parse({ params: req.params }).params;
    const customerId = req.user!.userId;

    const accessDetails = await photoDownloadAuthorizationService.getPhotoAccessDetails(customerId, photoId);
    if (!accessDetails.hasAccess) {
      return res.status(403).json({
        success: false,
        message: 'You do not have access to this photo',
        reason: accessDetails.reason,
      });
    }

    const photo = await prisma.photo.findUnique({
      where: { id: photoId },
      select: { id: true, fileName: true, originalS3Key: true },
    });
    if (!photo || !photo.originalS3Key) {
      return res.status(404).json({ success: false, message: 'Photo not found' });
    }

    const s3Response = await s3Client.send(
      new GetObjectCommand({
        Bucket: config.aws.s3.buckets.originals,
        Key: photo.originalS3Key,
      }),
    );

    const safeFileName = encodeURIComponent(photo.fileName || `photo-${photo.id}.jpg`);
    res.setHeader('Content-Type', s3Response.ContentType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
    if (s3Response.ContentLength) {
      res.setHeader('Content-Length', String(s3Response.ContentLength));
    }

    (s3Response.Body as any).pipe(res);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ success: false, message: error.errors[0].message });
    }
    console.error('Download proxy error:', error);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Failed to download photo' });
    } else {
      res.end();
    }
  }
};
