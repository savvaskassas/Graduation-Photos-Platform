import { ProcessingStatus } from '@prisma/client';
import { getPhotoPreviewUrl, getPhotoWatermarkUrl } from '../../utils/photo-urls';

// ─── Response DTOs ───────────────────────────────────────────────

/** Single photo processing status (returned from batch poll). */
export interface PhotoProcessingStatusDTO {
  id: string;
  processingStatus: ProcessingStatus;
  processingError: string | null;
  processedAt: Date | null;
  previewUrl: string;
  watermarkUrl: string;
  faceCount: number;
}

/** Aggregate processing summary for an entire event. */
export interface EventProcessingSummaryDTO {
  eventId: string;
  total: number;
  pending: number;
  processing: number;
  watermarked: number;
  processed: number;
  failed: number;
}

// ─── Prisma → DTO mappers ────────────────────────────────────────

/** Raw shape returned by the Prisma select in getProcessingStatus. */
interface PhotoStatusRow {
  id: string;
  processingStatus: ProcessingStatus;
  processingError: string | null;
  processedAt: Date | null;
  previewS3Key: string | null;
  watermarkS3Key: string | null;
  _count: { faces: number };
}

/** Map a Prisma photo-status row to a safe, URL-resolved DTO. */
export function toPhotoProcessingStatusDTO(row: PhotoStatusRow): PhotoProcessingStatusDTO {
  return {
    id: row.id,
    processingStatus: row.processingStatus,
    processingError: row.processingError,
    processedAt: row.processedAt,
    previewUrl: getPhotoPreviewUrl(row.previewS3Key),
    watermarkUrl: getPhotoWatermarkUrl(row.watermarkS3Key),
    faceCount: row._count.faces,
  };
}

/** Raw shape returned by the aggregate count query. */
interface StatusCountRow {
  processingStatus: ProcessingStatus;
  _count: { _all: number };
}

/** Map aggregate count rows into an EventProcessingSummaryDTO. */
export function toEventProcessingSummaryDTO(
  eventId: string,
  rows: StatusCountRow[],
): EventProcessingSummaryDTO {
  const counts: Record<string, number> = {};
  let total = 0;
  for (const row of rows) {
    counts[row.processingStatus] = row._count._all;
    total += row._count._all;
  }

  return {
    eventId,
    total,
    pending: (counts['PENDING'] ?? 0) + (counts['UPLOADED'] ?? 0),
    processing: (counts['PROCESSING'] ?? 0),
    watermarked: (counts['WATERMARKED'] ?? 0),
    processed: (counts['PROCESSED'] ?? 0),
    failed: (counts['FAILED'] ?? 0),
  };
}
