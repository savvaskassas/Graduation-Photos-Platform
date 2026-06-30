import prisma from '../../lib/prisma';
import { rekognitionService, IndexedFace } from '../../services/aws/rekognition.service';
import { config } from '../../config';

/**
 * Face Processing Service — AWS Rekognition backend
 *
 * Indexes the faces present in a photo into the photo's event Rekognition
 * collection. FaceIds returned by Rekognition are persisted on our `Face`
 * rows (via `embeddingRef`). Local embedding vectors are no longer stored.
 *
 * Called by PhotoPipelineService. This service owns only Face row writes
 * and Rekognition calls — it does NOT mutate Photo.processingStatus.
 */
export class FaceProcessingService {
  /**
   * Detect & index faces in a photo, persist them, and return the count.
   *
   * Idempotent: if the photo already has Face rows (e.g. from a previous
   * failed run), we first delete the stale indexed faces from Rekognition
   * before re-indexing, so we never accumulate duplicate server-side entries.
   */
  async detectAndPersistFaces(photoId: string): Promise<number> {
    const photo = await prisma.photo.findUnique({
      where: { id: photoId },
      include: {
        event: { select: { id: true, rekognitionCollectionId: true } },
        faces: { select: { id: true, embeddingRef: true } },
      },
    });

    if (!photo) {
      throw new Error(`Photo ${photoId} not found`);
    }
    if (!photo.originalS3Key) {
      throw new Error(`Photo ${photoId} has no originalS3Key`);
    }

    const collectionId = await this.resolveEventCollection(
      photo.event.id,
      photo.event.rekognitionCollectionId,
    );

    // Cleanup stale indexed faces from any previous attempt
    if (photo.faces.length > 0) {
      const stale = photo.faces
        .map((f) => f.embeddingRef)
        .filter((x): x is string => !!x);
      if (stale.length > 0) {
        try {
          await rekognitionService.deleteFaces({ collectionId, faceIds: stale });
        } catch (err: any) {
          console.warn(
            `[FACE] Stale-face cleanup failed photo=${photoId}: ${err.message}`,
          );
        }
      }
    }

    const bucket = config.aws.s3.buckets.originals;
    const indexed = await rekognitionService.indexFaces({
      collectionId,
      bucket,
      s3Key: photo.originalS3Key,
      externalImageId: photoId,
    });

    await this.persistFaces(photoId, indexed, photo.width, photo.height);

    console.log(
      `[FACE] photo=${photoId} indexed=${indexed.length} collection=${collectionId}`,
    );
    return indexed.length;
  }

  // ─── Private helpers ─────────────────────────────────────────────

  /**
   * Return the Rekognition collection id for the event, lazily creating it
   * (and persisting the id) for events created before this migration.
   */
  private async resolveEventCollection(
    eventId: string,
    existing: string | null,
  ): Promise<string> {
    if (existing) return existing;

    const collectionId = rekognitionService.buildCollectionId(eventId);
    await rekognitionService.createCollection(collectionId); // idempotent

    await prisma.event.update({
      where: { id: eventId },
      data: { rekognitionCollectionId: collectionId },
    });

    return collectionId;
  }

  /**
   * Replace all Face rows for a photo with the supplied Rekognition records.
   * Bounding boxes from Rekognition are fractional (0–1); we scale them to
   * image pixel dimensions when available, falling back to a 1000-unit
   * canvas so the existing bbox-to-overlay math on the UI still works.
   */
  private async persistFaces(
    photoId: string,
    faces: IndexedFace[],
    width: number | null,
    height: number | null,
  ): Promise<void> {
    const w = width ?? 1000;
    const h = height ?? 1000;

    const rows = faces.map((f, idx) => ({
      photoId,
      faceIndex: idx,
      boundingBoxX: Math.max(0, Math.round(f.boundingBox.left * w)),
      boundingBoxY: Math.max(0, Math.round(f.boundingBox.top * h)),
      boundingBoxWidth: Math.max(1, Math.round(f.boundingBox.width * w)),
      boundingBoxHeight: Math.max(1, Math.round(f.boundingBox.height * h)),
      embeddingRef: f.faceId,          // Rekognition FaceId (UUID)
      embeddingVector: null,           // unused in Rekognition mode
      confidence: f.confidence / 100,  // store as 0–1 for API compatibility
    }));

    await prisma.$transaction(async (tx) => {
      await tx.face.deleteMany({ where: { photoId } });
      if (rows.length > 0) {
        await tx.face.createMany({ data: rows });
      }
    });
  }
}


export const faceProcessingService = new FaceProcessingService();

