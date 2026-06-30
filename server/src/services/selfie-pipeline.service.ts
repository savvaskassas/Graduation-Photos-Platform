import prisma from '../lib/prisma';
import { rekognitionService, DetectedSingleFace } from './aws/rekognition.service';
import { MIN_SELFIE_CONFIDENCE } from '../modules/customer-face-profile/customer-face-profile.validation';
import { config } from '../config';

/**
 * Selfie Processing Pipeline — AWS Rekognition backend
 *
 * The customer uploads a selfie which is stored in the selfies bucket as
 * PENDING. This background job validates the image quality by calling
 * Rekognition DetectFaces on the S3 object and flips the profile to
 * PROCESSED or FAILED.
 *
 * Unlike the photo pipeline, the selfie is NOT indexed into any collection
 * — it's only used as the query image for SearchFacesByImage at match-time.
 */
export class SelfiePipelineService {
  /** Rekognition confidence is 0–100; the legacy threshold was on the
   *  0–1 scale, so we translate it here. */
  private readonly minConfidencePercent = MIN_SELFIE_CONFIDENCE * 100;

  async processSelfie(profileId: string): Promise<void> {
    try {
      // ── 1. PROCESSING ─────────────────────────────────────────────
      const profile = await prisma.customerFaceProfile.update({
        where: { id: profileId },
        data: { processingStatus: 'PROCESSING', processingError: null },
      });

      if (!profile) {
        throw new Error(`CustomerFaceProfile ${profileId} not found`);
      }
      if (!profile.selfieS3Key) {
        throw new Error(`CustomerFaceProfile ${profileId} has no selfieS3Key`);
      }

      // ── 2. Detect faces via Rekognition (no download) ─────────────
      const bucket = config.aws.s3.buckets.selfies;
      const faces = await rekognitionService.detectFaces({
        bucket,
        s3Key: profile.selfieS3Key,
      });

      // ── 3. Validate ────────────────────────────────────────────────
      const validationError = this.validateSingleFace(faces);
      if (validationError) {
        await this.markFailed(profileId, validationError);
        return; // user-fixable; no Bull retry
      }

      const face = faces[0];

      // ── 4. Optimistic concurrency guard ───────────────────────────
      const current = await prisma.customerFaceProfile.findUnique({
        where: { id: profileId },
        select: { selfieS3Key: true },
      });
      if (!current || current.selfieS3Key !== profile.selfieS3Key) {
        console.warn(
          `[SELFIE-PIPELINE] Stale job profile=${profileId} — newer upload pending`,
        );
        return;
      }

      // ── 5. PROCESSED ──────────────────────────────────────────────
      await prisma.customerFaceProfile.update({
        where: { id: profileId },
        data: {
          embeddingRef: `customer-${profile.customerId}`,
          embeddingStorageType: 'INLINE_TEXT',
          embeddingVector: null, // no longer used
          confidence: face.confidence / 100, // store as 0–1
          processingStatus: 'PROCESSED',
          processingError: null,
          processedAt: new Date(),
        },
      });

      console.log(
        `[SELFIE-PIPELINE] OK profile=${profileId} customer=${profile.customerId} ` +
        `confidence=${face.confidence.toFixed(1)}%`,
      );
    } catch (error: any) {
      // Infrastructure failure — Bull will retry
      console.error(`[SELFIE-PIPELINE] FATAL profile=${profileId}: ${error.message}`);
      await this.markFailed(profileId, error.message);
      throw error;
    }
  }

  // ─── Private helpers ────────────────────────────────────────────

  private validateSingleFace(faces: DetectedSingleFace[]): string | null {
    if (!faces || faces.length === 0) {
      return 'No face detected in the selfie. Please upload a clear photo of your face.';
    }
    if (faces.length > 1) {
      return 'Multiple faces detected. Please upload a selfie with only your face.';
    }
    const [face] = faces;
    if (face.confidence < this.minConfidencePercent) {
      return (
        `Face quality too low (${face.confidence.toFixed(0)}%). ` +
        'Please upload a well-lit, front-facing photo.'
      );
    }
    return null;
  }

  private async markFailed(profileId: string, error: string): Promise<void> {
    try {
      await prisma.customerFaceProfile.update({
        where: { id: profileId },
        data: {
          processingStatus: 'FAILED',
          processingError: error.slice(0, 2000),
          processedAt: new Date(),
        },
      });
    } catch (dbErr) {
      console.error(
        `[SELFIE-PIPELINE] Could not mark profile=${profileId} as FAILED:`,
        dbErr,
      );
    }
  }
}

export const selfiePipelineService = new SelfiePipelineService();
