import { ProcessingStatus } from '@prisma/client';
import { getSelfieUrl } from '../../utils/photo-urls';

// ─── Response DTO ────────────────────────────────────────────────

/** Selfie processing status returned to the customer. */
export interface SelfieProcessingStatusDTO {
  id: string;
  processingStatus: ProcessingStatus;
  processingError: string | null;
  processedAt: Date | null;
  confidence: number | null;
  selfieUrl: string;
}

// ─── Prisma → DTO mapper ────────────────────────────────────────

/** Raw shape returned by the Prisma select in getProcessingStatus. */
interface SelfieStatusRow {
  id: string;
  processingStatus: ProcessingStatus;
  processingError: string | null;
  processedAt: Date | null;
  confidence: number | null;
  selfieS3Key: string;
}

/** Map a Prisma selfie-status row to a safe DTO (no S3 keys). */
export function toSelfieProcessingStatusDTO(
  row: SelfieStatusRow,
): SelfieProcessingStatusDTO {
  return {
    id: row.id,
    processingStatus: row.processingStatus,
    processingError: row.processingError,
    processedAt: row.processedAt,
    confidence: row.confidence,
    selfieUrl: getSelfieUrl(row.selfieS3Key),
  };
}
