import prisma from '../lib/prisma';
import storageService from './storage';
import { imageProcessingService } from './image-processing.service';
import { faceProcessingService } from '../modules/face-processing/face-processing.service';
import { S3StorageService } from './storage/s3-storage.service';
import { LocalStorageService } from './storage/local-storage.service';
import { readFileSync } from 'fs';

/**
 * Photo Processing Pipeline
 *
 * Background chain for a single photo:
 *   1. Mark PROCESSING
 *   2. Load the original buffer (S3 download or local read)
 *   3. Generate preview → upload
 *   4. Generate watermarked preview → upload
 *   5. Mark WATERMARKED
 *   6. Index faces via Rekognition (takes the S3 key — no local file needed)
 *   7. Mark PROCESSED (face-detection failure is non-fatal)
 *
 * The pipeline owns ALL Photo.processingStatus transitions.
 */
export class PhotoPipelineService {
  async processPhoto(photoId: string): Promise<void> {
    try {
      // ── 1. PROCESSING ─────────────────────────────────────────────
      await prisma.photo.update({
        where: { id: photoId },
        data: { processingStatus: 'PROCESSING', processingError: null },
      });

      const photo = await prisma.photo.findUnique({ where: { id: photoId } });
      if (!photo) throw new Error(`Photo ${photoId} not found`);

      // ── 2. Load original buffer (needed for preview/watermark) ────
      let originalBuffer: Buffer;

      if (storageService instanceof S3StorageService) {
        originalBuffer = await storageService.downloadFile(photo.originalS3Key, 'originals');
      } else if (storageService instanceof LocalStorageService) {
        originalBuffer = readFileSync(storageService.getFullPath(photo.originalS3Key));
      } else {
        throw new Error('Unsupported storage backend');
      }

      // ── 3. Preview ────────────────────────────────────────────────
      let previewOk = false;
      try {
        const previewBuffer = await imageProcessingService.createPreview(originalBuffer);
        const previewResult = await storageService.uploadFile({
          buffer: previewBuffer,
          fileName: `${photoId}.jpg`,
          mimeType: 'image/jpeg',
          directory: `events/${photo.eventId}/previews`,
        });
        await prisma.photo.update({
          where: { id: photoId },
          data: { previewS3Key: previewResult.filePath },
        });
        previewOk = true;
        console.log(`[PIPELINE] Preview OK photo=${photoId}`);
      } catch (err: any) {
        console.error(`[PIPELINE] Preview FAIL photo=${photoId}: ${err.message}`);
      }

      // ── 4. Watermark ──────────────────────────────────────────────
      let watermarkOk = false;
      try {
        const watermarkBuffer = await imageProcessingService.createWatermarkedPreview(
          originalBuffer,
          { text: '© GRADUATION PHOTOS', opacity: 0.3, fontSize: 60 },
        );
        const watermarkResult = await storageService.uploadFile({
          buffer: watermarkBuffer,
          fileName: `${photoId}.jpg`,
          mimeType: 'image/jpeg',
          directory: `events/${photo.eventId}/watermarks`,
        });
        await prisma.photo.update({
          where: { id: photoId },
          data: { watermarkS3Key: watermarkResult.filePath },
        });
        watermarkOk = true;
        console.log(`[PIPELINE] Watermark OK photo=${photoId}`);
      } catch (err: any) {
        console.error(`[PIPELINE] Watermark FAIL photo=${photoId}: ${err.message}`);
      }

      // ── 5. WATERMARKED ────────────────────────────────────────────
      if (!previewOk && !watermarkOk) {
        await this.markFailed(photoId, 'Both preview and watermark generation failed');
        throw new Error('Preview and watermark generation both failed');
      }

      await prisma.photo.update({
        where: { id: photoId },
        data: { processingStatus: 'WATERMARKED' },
      });

      // Free buffer — face processing reads directly from S3
      originalBuffer = null!;

      // ── 6. Face indexing via Rekognition ──────────────────────────
      try {
        const faceCount = await faceProcessingService.detectAndPersistFaces(photoId);
        await prisma.photo.update({
          where: { id: photoId },
          data: {
            processingStatus: 'PROCESSED',
            processedAt: new Date(),
            processingError: null,
          },
        });
        console.log(`[PIPELINE] Complete photo=${photoId} faces=${faceCount}`);
      } catch (faceErr: any) {
        // Non-fatal: preview/watermark are ready, user-visible assets exist.
        console.error(
          `[PIPELINE] Face indexing FAIL photo=${photoId}: ${faceErr.message}`,
        );
        await prisma.photo.update({
          where: { id: photoId },
          data: {
            processingStatus: 'PROCESSED',
            processedAt: new Date(),
            processingError: `Face detection: ${faceErr.message}`,
          },
        });
      }
    } catch (error: any) {
      console.error(`[PIPELINE] FATAL photo=${photoId}: ${error.message}`);
      await this.markFailed(photoId, error.message);
      throw error;
    }
  }

  private async markFailed(photoId: string, error: string): Promise<void> {
    try {
      await prisma.photo.update({
        where: { id: photoId },
        data: {
          processingStatus: 'FAILED',
          processingError: error.slice(0, 2000),
          processedAt: new Date(),
        },
      });
    } catch (dbErr) {
      console.error(`[PIPELINE] Could not mark photo=${photoId} FAILED:`, dbErr);
    }
  }
}

export const photoPipelineService = new PhotoPipelineService();
