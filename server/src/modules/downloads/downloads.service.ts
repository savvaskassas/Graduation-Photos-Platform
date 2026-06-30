import { PrismaClient, OrderStatus, CartItemType } from '@prisma/client';
import { cloudFrontSigner } from '../../services/aws/cloudfront-signer';
import { photoDownloadAuthorizationService } from '../../services/authorization/photo-download-authorization.service';
import { SignedDownloadUrl } from '../../types/downloads.types';

const prisma = new PrismaClient();

class DownloadsService {
  /**
   * Check if customer can access photo
   * Delegates to authorization service
   */
  async canAccessPhoto(customerId: string, photoId: string): Promise<boolean> {
    return photoDownloadAuthorizationService.canAccessPhoto(customerId, photoId);
  }

  /**
   * Generate signed download URL for photo
   * This is the main method for generating secure download links
   * 
   * NOTE: Authorization should be checked by caller before calling this method
   * to avoid duplicate database queries
   */
  async generateSignedDownloadUrl(customerId: string, photoId: string): Promise<SignedDownloadUrl> {
    // Get photo with S3 key
    const photo = await prisma.photo.findUnique({
      where: { id: photoId },
      select: {
        id: true,
        originalS3Key: true,
        fileName: true,
      },
    });

    if (!photo) {
      throw new Error('Photo not found');
    }

    if (!photo.originalS3Key) {
      throw new Error('Photo original not available');
    }

    // Generate signed URL
    const signedUrl = cloudFrontSigner.generateSignedUrl(photo.originalS3Key);
    const expiresAt = cloudFrontSigner.getExpirationTime();
    const expiresIn = Math.floor((expiresAt.getTime() - Date.now()) / 1000);

    return {
      downloadUrl: signedUrl,
      expiresAt,
      expiresIn,
    };
  }

  /**
   * Get list of downloadable photos for an order
   */
  async getOrderDownloads(customerId: string, orderId: string) {
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        customerId,
        status: OrderStatus.PAID,
      },
      include: {
        items: {
          include: {
            photo: {
              select: {
                id: true,
                fileName: true,
                previewS3Key: true,
                watermarkS3Key: true,
                width: true,
                height: true,
                fileSize: true,
              },
            },
          },
        },
        event: true,
      },
    });

    if (!order) {
      throw new Error('Order not found or not paid');
    }

    // Check if full gallery was purchased
    const hasFullGallery = order.items.some(
      (item) => item.itemType === CartItemType.FULL_GALLERY
    );

    if (hasFullGallery) {
      // Return all event photos
      const photos = await prisma.photo.findMany({
        where: { eventId: order.eventId },
        select: {
          id: true,
          fileName: true,
          previewS3Key: true,
          watermarkS3Key: true,
          width: true,
          height: true,
          fileSize: true,
        },
      });
      return photos;
    }

    // Return only purchased photos
    return order.items
      .filter((item) => item.photo)
      .map((item) => item.photo!);
  }
}

export const downloadsService = new DownloadsService();
