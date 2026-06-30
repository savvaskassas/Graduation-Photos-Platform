import prisma from '../../lib/prisma';
import { transformPhotoUrls } from '../../utils/photo-urls';

export class PublicEventsService {
  /**
   * Get public event details by ID
   * Returns safe public data: event info, photographer public profile,
   * PROCESSED photo count, and pricing for display.
   */
  async getPublicEventById(eventId: string) {
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        photographer: {
          select: {
            id: true,
            fullName: true,
            displayName: true,
            studioName: true,
            profileImageUrl: true,
          },
        },
        _count: {
          select: {
            photos: {
              where: { processingStatus: 'PROCESSED' },
            },
          },
        },
      },
    });

    if (!event) {
      return null;
    }

    return {
      id: event.id,
      title: event.title,
      university: event.university,
      department: event.department,
      date: event.date,
      location: event.location,
      description: event.description,
      coverImageUrl: event.coverImageUrl,
      photographer: {
        id: event.photographer.id,
        name: event.photographer.displayName || event.photographer.fullName,
        studioName: event.photographer.studioName,
        avatarUrl: event.photographer.profileImageUrl,
      },
      photoCount: event._count.photos,
      pricing: {
        singlePhotoPrice: event.singlePhotoPrice,
        fivePhotoPackPrice: event.fivePhotoPackPrice,
        fullGalleryPrice: event.fullGalleryPrice,
        currency: event.currency,
      },
      createdAt: event.createdAt,
    };
  }

  /**
   * Get preview photos for an event (safe CloudFront URLs only).
   * Never exposes raw S3 keys or original image paths.
   */
  async getEventPreviewPhotos(eventId: string, limit: number = 12) {
    const photos = await prisma.photo.findMany({
      where: {
        eventId,
        processingStatus: 'PROCESSED',
      },
      select: {
        id: true,
        previewS3Key: true,
        watermarkS3Key: true,
        fileName: true,
        width: true,
        height: true,
      },
      take: limit,
      orderBy: {
        uploadedAt: 'desc',
      },
    });

    return photos.map((photo) => {
      const urls = transformPhotoUrls(photo);
      return {
        id: photo.id,
        previewUrl: urls.previewUrl,
        watermarkUrl: urls.watermarkUrl,
        fileName: photo.fileName,
        width: photo.width,
        height: photo.height,
      };
    });
  }

  /**
   * Get event-specific matches for a customer.
   * Returns CloudFront URLs — never raw S3 keys.
   */
  async getEventMatchesForCustomer(eventId: string, customerId: string) {
    const matches = await prisma.match.findMany({
      where: {
        eventId,
        customerId,
        isHidden: false,
      },
      include: {
        photo: {
          select: {
            id: true,
            previewS3Key: true,
            watermarkS3Key: true,
            fileName: true,
            width: true,
            height: true,
          },
        },
        event: {
          select: {
            id: true,
            title: true,
            university: true,
            department: true,
            date: true,
          },
        },
        face: {
          select: {
            id: true,
            confidence: true,
          },
        },
      },
      orderBy: {
        similarityScore: 'desc',
      },
    });

    return matches.map((match) => {
      const urls = transformPhotoUrls(match.photo);
      return {
        id: match.id,
        photo: {
          id: match.photo.id,
          previewUrl: urls.previewUrl,
          watermarkUrl: urls.watermarkUrl,
          fileName: match.photo.fileName,
          width: match.photo.width,
          height: match.photo.height,
        },
        event: match.event,
        similarityScore: match.similarityScore,
        face: {
          confidence: match.face.confidence,
        },
        createdAt: match.createdAt,
      };
    });
  }
}

export const publicEventsService = new PublicEventsService();
