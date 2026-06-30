import prisma from '../../lib/prisma';
import storageService from '../../services/storage';
import { AppError } from '../../utils/errors';
import { getSelfieUrl } from '../../utils/photo-urls';
import { getFileExtension } from '../../services/aws/s3-keys';
import { validateSelfieFile } from './customer-face-profile.validation';
import { addSelfieToProcessingQueue } from '../../queues/selfie-processing.queue';

export interface UploadedFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

export class CustomerFaceProfileService {
  /**
   * Upload selfie — fast path.
   *
   * Steps (all synchronous / fast):
   *   1. Validate file (mime, size)
   *   2. Upload selfie to S3
   *   3. Upsert CustomerFaceProfile with processingStatus = PENDING
   *   4. Enqueue background pipeline job
   *   5. Return profile (status: PENDING) immediately
   *
   * The worker later runs face detection, validates the result, and
   * updates the profile to PROCESSED or FAILED.
   */
  async uploadSelfie(customerId: string, file: UploadedFile) {
    // ── 1. File validation ────────────────────────────────────────
    validateSelfieFile(file.mimetype, file.size);

    const extension = getFileExtension(file.originalname, file.mimetype);

    // ── 2. Upload selfie to S3 ────────────────────────────────────
    const uploadResult = await storageService.uploadFile({
      buffer: file.buffer,
      fileName: `selfie.${extension}`,
      mimeType: file.mimetype,
      directory: `customers/${customerId}`,
    });

    // ── 3. Upsert profile as PENDING ──────────────────────────────
    const profile = await this.upsertPendingProfile(
      customerId,
      uploadResult.filePath,
    );

    // ── 4. Enqueue background processing ──────────────────────────
    try {
      await addSelfieToProcessingQueue({
        customerId,
        selfieS3Key: uploadResult.filePath,
        profileId: profile.id,
      });
    } catch (queueError) {
      console.error(
        `[SELFIE] Failed to enqueue profile=${profile.id} (non-critical):`,
        queueError,
      );
      // Profile is saved with PENDING — can be re-queued via sweep
    }

    console.log(`[SELFIE] Queued profile=${profile.id} customer=${customerId}`);

    return {
      ...profile,
      selfieUrl: getSelfieUrl(profile.selfieS3Key),
    };
  }

  async getMyProfile(customerId: string) {
    const profile = await prisma.customerFaceProfile.findUnique({
      where: { customerId },
    });

    if (!profile) {
      throw new AppError('No face profile found', 404);
    }

    // Don't send internal fields to client, add public URL
    const {
      embeddingVector,
      embeddingRef,
      embeddingStorageType,
      selfieS3Key,
      ...safeProfile
    } = profile;

    return {
      ...safeProfile,
      selfieUrl: getSelfieUrl(profile.selfieS3Key),
    };
  }

  async deleteMyProfile(customerId: string) {
    const profile = await prisma.customerFaceProfile.findUnique({
      where: { customerId },
    });

    if (!profile) {
      throw new AppError('No face profile found', 404);
    }

    // Delete selfie from storage using S3 key
    try {
      await storageService.deleteFile(profile.selfieS3Key);
    } catch (error) {
      console.error('Failed to delete selfie from storage:', error);
    }

    // Delete from database
    await prisma.customerFaceProfile.delete({
      where: { customerId },
    });

    return { message: 'Face profile deleted successfully' };
  }

  /**
   * Get selfie processing status for the current customer.
   * Returns the raw Prisma row — controller maps it to a DTO.
   */
  async getProcessingStatus(customerId: string) {
    const profile = await prisma.customerFaceProfile.findUnique({
      where: { customerId },
      select: {
        id: true,
        processingStatus: true,
        processingError: true,
        processedAt: true,
        confidence: true,
        selfieS3Key: true,
      },
    });

    return profile;
  }

  // ─── Private helpers ───────────────────────────────────────────────

  /**
   * Create or replace the customer's face profile in PENDING state.
   * Clears any previous embedding data — the pipeline will populate it.
   * If replacing, deletes the old selfie from S3.
   */
  private async upsertPendingProfile(
    customerId: string,
    selfieS3Key: string,
  ) {
    const existing = await prisma.customerFaceProfile.findUnique({
      where: { customerId },
    });

    const pendingData = {
      selfieS3Key,
      embeddingRef: null,
      embeddingVector: null,
      confidence: null,
      processingStatus: 'PENDING' as const,
      processingError: null,
      processedAt: null,
    };

    if (existing) {
      // Delete old selfie (best-effort)
      try {
        await storageService.deleteFile(existing.selfieS3Key);
      } catch (err) {
        console.error('[SELFIE] Failed to delete old selfie:', err);
      }

      return prisma.customerFaceProfile.update({
        where: { customerId },
        data: pendingData,
      });
    }

    return prisma.customerFaceProfile.create({
      data: { customerId, ...pendingData },
    });
  }
}

export const customerFaceProfileService = new CustomerFaceProfileService();
