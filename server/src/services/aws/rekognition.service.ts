import {
  RekognitionClient,
  CreateCollectionCommand,
  DeleteCollectionCommand,
  IndexFacesCommand,
  SearchFacesByImageCommand,
  DetectFacesCommand,
  DeleteFacesCommand,
  ListCollectionsCommand,
  ResourceAlreadyExistsException,
  ResourceNotFoundException,
  QualityFilter,
  Attribute,
} from '@aws-sdk/client-rekognition';
import { config } from '../../config';

/**
 * AWS Rekognition Service
 *
 * Wraps Amazon Rekognition collection/indexing/search operations used by
 * the face-matching pipeline. Replaces the previous InsightFace micro-service.
 *
 * Collection naming: one Rekognition collection per event.
 *   collectionId = `event-<eventId>`  (alphanumeric + '-' + '_' + '.', ≤255 chars)
 *
 * Rekognition similarity is reported on a 0–100 scale. The rest of the
 * system stores similarity as 0–1, so the service exposes raw 0–100 values
 * and callers divide by 100 when persisting.
 */

export interface IndexedFace {
  /** Rekognition FaceId (UUID) — stored on Face.embeddingRef */
  faceId: string;
  /** Rekognition confidence 0–100 (detection confidence) */
  confidence: number;
  /** Fractional bounding box (0–1) relative to image dimensions */
  boundingBox: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
  /** ExternalImageId used when indexing (we set this to photoId) */
  externalImageId: string | null;
}

export interface DetectedSingleFace {
  /** Detection confidence 0–100 */
  confidence: number;
  /** Fractional bounding box */
  boundingBox: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
}

export interface SearchMatch {
  /** Rekognition FaceId of the matched indexed face */
  faceId: string;
  /** ExternalImageId of the matched indexed face (we set this to photoId) */
  externalImageId: string | null;
  /** Similarity 0–100 */
  similarity: number;
}

class RekognitionService {
  private readonly client: RekognitionClient;

  constructor() {
    // Uses EC2 IAM role credentials in production, falls back to default
    // credential chain otherwise (env, shared credentials, etc.).
    this.client = new RekognitionClient({ region: config.aws.region });
  }

  /**
   * Build the collection ID for an event.
   * Stored on Event.rekognitionCollectionId so renames are a one-line change.
   */
  buildCollectionId(eventId: string): string {
    return `event-${eventId}`;
  }

  /**
   * Create a Rekognition collection. Idempotent — an already-existing
   * collection is treated as success.
   */
  async createCollection(collectionId: string): Promise<void> {
    try {
      await this.client.send(new CreateCollectionCommand({ CollectionId: collectionId }));
      console.log(`[REKOGNITION] Collection created: ${collectionId}`);
    } catch (err: any) {
      if (err instanceof ResourceAlreadyExistsException) {
        console.log(`[REKOGNITION] Collection already exists: ${collectionId}`);
        return;
      }
      throw err;
    }
  }

  /**
   * Delete a collection. Safe on missing collection.
   */
  async deleteCollection(collectionId: string): Promise<void> {
    try {
      await this.client.send(new DeleteCollectionCommand({ CollectionId: collectionId }));
      console.log(`[REKOGNITION] Collection deleted: ${collectionId}`);
    } catch (err: any) {
      if (err instanceof ResourceNotFoundException) {
        console.warn(`[REKOGNITION] Collection missing on delete: ${collectionId}`);
        return;
      }
      throw err;
    }
  }

  /**
   * Index all faces in a photo referenced by its S3 key.
   * Faces are stored server-side in the given collection so they can be
   * searched later with SearchFacesByImage.
   *
   * @param params.collectionId  Event collection
   * @param params.bucket        S3 bucket holding the photo
   * @param params.s3Key         Key of the original photo
   * @param params.externalImageId  Persisted on each face (we use photoId)
   */
  async indexFaces(params: {
    collectionId: string;
    bucket: string;
    s3Key: string;
    externalImageId: string;
  }): Promise<IndexedFace[]> {
    const response = await this.client.send(
      new IndexFacesCommand({
        CollectionId: params.collectionId,
        ExternalImageId: params.externalImageId,
        Image: { S3Object: { Bucket: params.bucket, Name: params.s3Key } },
        DetectionAttributes: [Attribute.DEFAULT],
        QualityFilter: QualityFilter.AUTO,
        MaxFaces: 20,
      }),
    );

    const records = response.FaceRecords ?? [];
    return records
      .filter((r) => r.Face && r.Face.FaceId)
      .map((r) => ({
        faceId: r.Face!.FaceId!,
        confidence: r.Face!.Confidence ?? 0,
        boundingBox: {
          left: r.Face!.BoundingBox?.Left ?? 0,
          top: r.Face!.BoundingBox?.Top ?? 0,
          width: r.Face!.BoundingBox?.Width ?? 0,
          height: r.Face!.BoundingBox?.Height ?? 0,
        },
        externalImageId: r.Face!.ExternalImageId ?? null,
      }));
  }

  /**
   * Detect faces in an image (no collection involvement).
   * Used for selfie quality gate: we want exactly one good-quality face.
   */
  async detectFaces(params: {
    bucket: string;
    s3Key: string;
  }): Promise<DetectedSingleFace[]> {
    const response = await this.client.send(
      new DetectFacesCommand({
        Image: { S3Object: { Bucket: params.bucket, Name: params.s3Key } },
        Attributes: [Attribute.DEFAULT],
      }),
    );

    const details = response.FaceDetails ?? [];
    return details.map((d) => ({
      confidence: d.Confidence ?? 0,
      boundingBox: {
        left: d.BoundingBox?.Left ?? 0,
        top: d.BoundingBox?.Top ?? 0,
        width: d.BoundingBox?.Width ?? 0,
        height: d.BoundingBox?.Height ?? 0,
      },
    }));
  }

  /**
   * Search an event's collection for faces that match the given selfie image.
   * Returns similarities on a 0–100 scale.
   *
   * @param params.collectionId      Event collection
   * @param params.bucket            Bucket holding the selfie
   * @param params.s3Key             Key of the selfie image
   * @param params.similarityThreshold  0–100 (default 80)
   * @param params.maxFaces          max matches to return (default 100)
   */
  async searchFacesByImage(params: {
    collectionId: string;
    bucket: string;
    s3Key: string;
    similarityThreshold?: number;
    maxFaces?: number;
  }): Promise<SearchMatch[]> {
    try {
      const response = await this.client.send(
        new SearchFacesByImageCommand({
          CollectionId: params.collectionId,
          Image: { S3Object: { Bucket: params.bucket, Name: params.s3Key } },
          FaceMatchThreshold: params.similarityThreshold ?? 80,
          MaxFaces: params.maxFaces ?? 100,
        }),
      );

      const matches = response.FaceMatches ?? [];
      return matches
        .filter((m) => m.Face && m.Face.FaceId)
        .map((m) => ({
          faceId: m.Face!.FaceId!,
          externalImageId: m.Face!.ExternalImageId ?? null,
          similarity: m.Similarity ?? 0,
        }));
    } catch (err: any) {
      // InvalidParameterException is thrown when the query image has no face
      // at all. Surface that as a user-friendly empty result so the caller
      // can report "no matches" instead of crashing.
      if (err?.name === 'InvalidParameterException') {
        console.warn(
          `[REKOGNITION] SearchFacesByImage: no detectable face in query image ` +
          `(${params.s3Key})`,
        );
        return [];
      }
      throw err;
    }
  }

  /**
   * Remove specific FaceIds from a collection.
   * Used when a photo is deleted or re-indexed.
   */
  async deleteFaces(params: {
    collectionId: string;
    faceIds: string[];
  }): Promise<void> {
    if (params.faceIds.length === 0) return;

    try {
      await this.client.send(
        new DeleteFacesCommand({
          CollectionId: params.collectionId,
          FaceIds: params.faceIds,
        }),
      );
    } catch (err: any) {
      if (err instanceof ResourceNotFoundException) {
        // Collection already gone — nothing to clean up
        return;
      }
      throw err;
    }
  }

  /**
   * Health probe for the worker startup gate.
   * ListCollections is a lightweight authenticated call.
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.client.send(new ListCollectionsCommand({ MaxResults: 1 }));
      return true;
    } catch (err) {
      return false;
    }
  }
}

export const rekognitionService = new RekognitionService();
