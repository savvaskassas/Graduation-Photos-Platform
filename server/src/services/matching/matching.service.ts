import prisma from '../../lib/prisma';
import { transformPhotoUrls } from '../../utils/photo-urls';
import { rekognitionService } from '../../services/aws/rekognition.service';
import { config } from '../../config';

/**
 * Matching Service — AWS Rekognition backend
 *
 * For a given customer + event:
 *   1. Load the event's Rekognition collection id
 *   2. SearchFacesByImage using the customer's selfie (direct S3 reference)
 *   3. Resolve Rekognition FaceIds → our Face rows → Photo rows (event-scoped)
 *   4. Dedupe by photoId keeping max similarity
 *   5. Return top-N candidates
 *
 * Similarity is stored as 0–1 (Rekognition returns 0–100, we divide by 100)
 * so the public API shape is unchanged. Default threshold is 0.80.
 */
export interface MatchCandidate {
  photoId: string;
  faceId: string;
  similarityScore: number;
  photo: {
    id: string;
    fileName: string;
    previewS3Key: string | null;
    watermarkS3Key: string | null;
    eventId: string;
  };
}

const matchIncludes = {
  photo: {
    select: {
      id: true,
      fileName: true,
      previewS3Key: true,
      watermarkS3Key: true,
      eventId: true,
      createdAt: true,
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
      boundingBoxX: true,
      boundingBoxY: true,
      boundingBoxWidth: true,
      boundingBoxHeight: true,
    },
  },
} as const;

class MatchingService {
  private readonly DEFAULT_THRESHOLD = 0.80; // Rekognition similarity (0–1 scale)
  private readonly DEFAULT_TOP_N = 100;

  async runMatching(
    customerId: string,
    options: { eventId: string; threshold?: number; topN?: number },
  ): Promise<MatchCandidate[]> {
    const { eventId, threshold = this.DEFAULT_THRESHOLD, topN = this.DEFAULT_TOP_N } = options;

    // ── 1. Customer face profile ─────────────────────────────────
    const profile = await prisma.customerFaceProfile.findUnique({
      where: { customerId },
      select: {
        id: true,
        selfieS3Key: true,
        processingStatus: true,
      },
    });
    if (!profile) {
      throw new Error('Customer face profile not found. Please upload a selfie first.');
    }
    if (profile.processingStatus !== 'PROCESSED') {
      throw new Error(
        'Your selfie is still being processed. Please try again in a moment.',
      );
    }
    if (!profile.selfieS3Key) {
      throw new Error('Selfie image missing. Please re-upload your selfie.');
    }

    // ── 2. Event collection ──────────────────────────────────────
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, rekognitionCollectionId: true },
    });
    if (!event) {
      throw new Error('Event not found');
    }
    // Lazy-create collection for legacy events
    let collectionId = event.rekognitionCollectionId;
    if (!collectionId) {
      collectionId = rekognitionService.buildCollectionId(eventId);
      await rekognitionService.createCollection(collectionId);
      await prisma.event.update({
        where: { id: eventId },
        data: { rekognitionCollectionId: collectionId },
      });
    }

    // ── 3. SearchFacesByImage ───────────────────────────────────
    const searchResults = await rekognitionService.searchFacesByImage({
      collectionId,
      bucket: config.aws.s3.buckets.selfies,
      s3Key: profile.selfieS3Key,
      similarityThreshold: threshold * 100, // Rekognition expects 0–100
      maxFaces: Math.max(topN, 20),
    });

    if (searchResults.length === 0) {
      return [];
    }

    // ── 4. Map Rekognition FaceIds → DB Face rows (event-scoped) ─
    const rekognitionFaceIds = searchResults.map((m) => m.faceId);
    const faces = await prisma.face.findMany({
      where: {
        embeddingRef: { in: rekognitionFaceIds },
        photo: { eventId, processingStatus: 'PROCESSED' },
      },
      include: {
        photo: {
          select: {
            id: true,
            fileName: true,
            previewS3Key: true,
            watermarkS3Key: true,
            eventId: true,
          },
        },
      },
    });

    const faceByRekId = new Map(faces.map((f) => [f.embeddingRef!, f]));
    const candidatesByPhoto = new Map<string, MatchCandidate>();

    for (const result of searchResults) {
      const face = faceByRekId.get(result.faceId);
      if (!face) continue; // Face belongs to another event or was deleted

      const score = result.similarity / 100; // store as 0–1
      const photoId = face.photo.id;

      const existing = candidatesByPhoto.get(photoId);
      if (!existing || score > existing.similarityScore) {
        candidatesByPhoto.set(photoId, {
          photoId,
          faceId: face.id,
          similarityScore: score,
          photo: face.photo,
        });
      }
    }

    // ── 5. Sort + slice ──────────────────────────────────────────
    return Array.from(candidatesByPhoto.values())
      .sort((a, b) => b.similarityScore - a.similarityScore)
      .slice(0, topN);
  }

  async storeMatches(
    customerId: string,
    eventId: string,
    matches: MatchCandidate[],
  ): Promise<void> {
    const profile = await prisma.customerFaceProfile.findUnique({
      where: { customerId },
      select: { id: true },
    });

    await prisma.$transaction(async (tx) => {
      await tx.match.deleteMany({ where: { customerId, eventId } });
      if (matches.length > 0) {
        await tx.match.createMany({
          data: matches.map((m) => ({
            customerId,
            customerFaceProfileId: profile?.id ?? null,
            eventId,
            photoId: m.photoId,
            faceId: m.faceId,
            similarityScore: m.similarityScore,
            isHidden: false,
          })),
        });
      }
    });
  }

  async getCustomerMatches(
    customerId: string,
    options?: { eventId?: string; includeHidden?: boolean },
  ) {
    const eventId = options?.eventId;
    const includeHidden = options?.includeHidden ?? false;

    const matches = await prisma.match.findMany({
      where: {
        customerId,
        ...(eventId && { eventId }),
        ...(!includeHidden && { isHidden: false }),
      },
      include: matchIncludes,
      orderBy: { similarityScore: 'desc' },
    });

    return matches.map((m) => ({
      ...m,
      photo: transformPhotoUrls(m.photo),
    }));
  }

  async hideMatch(matchId: string, customerId: string) {
    const match = await prisma.match.findFirst({ where: { id: matchId, customerId } });
    if (!match) throw new Error('Match not found');
    await prisma.match.update({ where: { id: matchId }, data: { isHidden: true } });
  }

  async unhideMatch(matchId: string, customerId: string) {
    const match = await prisma.match.findFirst({ where: { id: matchId, customerId } });
    if (!match) throw new Error('Match not found');
    await prisma.match.update({ where: { id: matchId }, data: { isHidden: false } });
  }
}

export const matchingService = new MatchingService();
