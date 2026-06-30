import prisma from '../../lib/prisma';
import storageService from '../../services/storage';
import { AppError } from '../../utils/errors';
import { addPhotoToProcessingQueue } from '../../queues/photo-processing.queue';
import { validateImageFile } from './photos.validation';
import { getFileExtension } from '../../services/aws/s3-keys';
import { rekognitionService } from '../../services/aws/rekognition.service';
import { v4 as uuidv4 } from 'uuid';
import {
  toPhotoProcessingStatusDTO,
  toEventProcessingSummaryDTO,
  type PhotoProcessingStatusDTO,
  type EventProcessingSummaryDTO,
} from './photos.dto';

export interface UploadedFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

export class PhotosService {
  /**
   * Upload photos — fast path.
   *
   * For each file the endpoint:
   *   1. Validates the file (mime, size)
   *   2. Reads image dimensions (lightweight metadata)
   *   3. Uploads the **original only** to S3
   *   4. Creates a DB record (processingStatus = PENDING)
   *   5. Enqueues a background job for the heavy work
   *      (preview → watermark → face detection)
   *
   * This returns immediately so the HTTP response is fast even for
   * large batches. The worker picks up each photo and runs the full
   * pipeline asynchronously.
   */
  async uploadPhotos(
    eventId: string,
    photographerId: string,
    files: UploadedFile[]
  ): Promise<any[]> {
    // Verify event exists and belongs to photographer
    const event = await prisma.event.findUnique({
      where: { id: eventId },
    });

    if (!event) {
      throw new AppError('Event not found', 404);
    }

    if (event.photographerId !== photographerId) {
      throw new AppError('You are not authorized to upload photos to this event', 403);
    }

    const uploadedPhotos = [];

    for (const file of files) {
      try {
        // 1. Validate
        validateImageFile(file.mimetype, file.size);

        const photoId = uuidv4();
        const extension = getFileExtension(file.originalname, file.mimetype);

        // 2. Lightweight metadata (dimensions only — no sharp resize)
        const metadata = await storageService.getImageMetadata(file.buffer);

        // 3. Upload original to storage
        const originalResult = await storageService.uploadFile({
          buffer: file.buffer,
          fileName: `${photoId}.${extension}`,
          mimeType: file.mimetype,
          directory: `events/${eventId}/originals`,
        });

        // 4. Create DB record — PENDING means "queued for background processing"
        const photo = await prisma.photo.create({
          data: {
            eventId,
            uploaderId: photographerId,
            originalS3Key: originalResult.filePath,
            previewS3Key: null,
            watermarkS3Key: null,
            previewUrl: null,
            fileName: file.originalname,
            mimeType: file.mimetype,
            fileSize: file.size,
            width: metadata.width,
            height: metadata.height,
            processingStatus: 'PENDING',
          },
        });

        // 5. Enqueue background pipeline (preview + watermark + face detection)
        try {
          await addPhotoToProcessingQueue({
            photoId: photo.id,
            eventId,
            filePath: originalResult.filePath,
          });
        } catch (queueError) {
          console.error(
            `[UPLOAD] Failed to enqueue photo=${photo.id} (non-critical):`,
            queueError,
          );
          // Photo is saved — can be re-queued manually or by a sweep job
        }

        uploadedPhotos.push(photo);
        console.log(
          `[UPLOAD] Queued photo=${photo.id} file=${file.originalname}`,
        );
      } catch (error: any) {
        console.error(
          `[UPLOAD] Failed file=${file.originalname}: ${error.message}`,
        );
        // Continue with other files
      }
    }

    if (uploadedPhotos.length === 0) {
      throw new AppError('Failed to upload any photos. Check server logs for details.', 500);
    }

    return uploadedPhotos;
  }

  /**
   * Get processing status for multiple photos (batch polling).
   * Returns only the fields the frontend needs to show progress,
   * with S3 keys resolved to public CloudFront URLs.
   */
  async getProcessingStatus(
    photoIds: string[],
    photographerId: string,
  ): Promise<PhotoProcessingStatusDTO[]> {
    const photos = await prisma.photo.findMany({
      where: {
        id: { in: photoIds },
        uploader: { id: photographerId },
      },
      select: {
        id: true,
        processingStatus: true,
        processingError: true,
        processedAt: true,
        previewS3Key: true,
        watermarkS3Key: true,
        _count: { select: { faces: true } },
      },
    });

    return photos.map(toPhotoProcessingStatusDTO);
  }

  /**
   * Get aggregate processing summary for all photos in an event.
   * Returns counts by status so the frontend can show a progress bar
   * without knowing individual photo IDs.
   */
  async getEventProcessingSummary(
    eventId: string,
    photographerId: string,
  ): Promise<EventProcessingSummaryDTO> {
    // Verify event exists and belongs to photographer
    const event = await prisma.event.findUnique({
      where: { id: eventId },
    });

    if (!event) {
      throw new AppError('Event not found', 404);
    }

    if (event.photographerId !== photographerId) {
      throw new AppError('You are not authorized to view this event', 403);
    }

    const rows = await prisma.photo.groupBy({
      by: ['processingStatus'],
      where: { eventId },
      _count: { _all: true },
    });

    return toEventProcessingSummaryDTO(eventId, rows);
  }

  async getEventPhotos(eventId: string, photographerId: string) {
    // Verify event belongs to photographer
    const event = await prisma.event.findUnique({
      where: { id: eventId },
    });

    if (!event) {
      throw new AppError('Event not found', 404);
    }

    if (event.photographerId !== photographerId) {
      throw new AppError('You are not authorized to view these photos', 403);
    }

    // Get photos with face detection count
    const photos = await prisma.photo.findMany({
      where: { eventId },
      select: {
        id: true,
        eventId: true,
        uploaderId: true,
        previewS3Key: true,
        watermarkS3Key: true,
        fileName: true,
        mimeType: true,
        fileSize: true,
        width: true,
        height: true,
        uploadedAt: true,
        processingStatus: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: { faces: true },
        },
      },
      orderBy: { uploadedAt: 'desc' },
    });

    // Return photos with S3 keys (controller will transform to URLs)
    return photos;
  }

  async getPhotoById(photoId: string, photographerId: string) {
    const photo = await prisma.photo.findUnique({
      where: { id: photoId },
      include: {
        event: true,
        faces: true,
      },
    });

    if (!photo) {
      throw new AppError('Photo not found', 404);
    }

    if (photo.event.photographerId !== photographerId) {
      throw new AppError('You are not authorized to view this photo', 403);
    }

    // Return photo with S3 keys (controller will transform to URLs)
    return photo;
  }

  async deletePhoto(photoId: string, photographerId: string) {
    const photo = await prisma.photo.findUnique({
      where: { id: photoId },
      include: {
        event: { select: { id: true, photographerId: true, rekognitionCollectionId: true } },
        faces: { select: { embeddingRef: true } },
      },
    });

    if (!photo) {
      throw new AppError('Photo not found', 404);
    }

    if (photo.event.photographerId !== photographerId) {
      throw new AppError('You are not authorized to delete this photo', 403);
    }

    // Remove the photo's faces from the Rekognition collection so the
    // collection stays in sync with the database. Non-fatal — the DB
    // cascade is the source of truth for the product.
    if (photo.event.rekognitionCollectionId && photo.faces.length > 0) {
      const faceIds = photo.faces
        .map((f) => f.embeddingRef)
        .filter((x): x is string => !!x);
      if (faceIds.length > 0) {
        try {
          await rekognitionService.deleteFaces({
            collectionId: photo.event.rekognitionCollectionId,
            faceIds,
          });
        } catch (err: any) {
          console.error(
            `[PHOTOS] Rekognition face cleanup failed photo=${photoId}: ${err.message}`,
          );
        }
      }
    }

    // Delete from database (cascade will delete face detections)
    await prisma.photo.delete({
      where: { id: photoId },
    });

    // Delete files from storage using S3 keys
    try {
      await storageService.deleteFile(photo.originalS3Key);
      if (photo.previewS3Key) {
        await storageService.deleteFile(photo.previewS3Key);
      }
      if (photo.watermarkS3Key && photo.watermarkS3Key !== photo.previewS3Key) {
        await storageService.deleteFile(photo.watermarkS3Key);
      }
    } catch (error) {
      console.error('Failed to delete files from storage:', error);
      // Don't throw error if file deletion fails
    }

    return { message: 'Photo deleted successfully' };
  }

}

export const photosService = new PhotosService();
