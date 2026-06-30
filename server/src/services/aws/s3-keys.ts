import path from 'path';
import { PhotoType, S3KeyComponents, SelfieKeyComponents } from '../../types/aws.types';

/**
 * Build S3 key for event photo (original, preview, or watermark)
 * 
 * Pattern: events/{eventId}/{type}s/{photoId}.{ext}
 * Examples:
 *   - events/evt_123/originals/photo_456.jpg
 *   - events/evt_123/previews/photo_456.jpg
 *   - events/evt_123/watermarks/photo_456.jpg
 */
export function buildPhotoS3Key(components: S3KeyComponents): string {
  const { eventId, photoId, type, extension } = components;
  const typeFolder = `${type}s`; // original -> originals, preview -> previews, watermark -> watermarks
  return `events/${eventId}/${typeFolder}/${photoId}.${extension}`;
}

/**
 * Build S3 key for customer selfie
 * 
 * Pattern: customers/{customerId}/selfie.{ext}
 * Example: customers/usr_789/selfie.jpg
 */
export function buildSelfieS3Key(components: SelfieKeyComponents): string {
  const { customerId, extension } = components;
  return `customers/${customerId}/selfie.${extension}`;
}

/**
 * Extract file extension from filename or mime type
 */
export function getFileExtension(fileName: string, mimeType?: string): string {
  // Try to get extension from filename
  const ext = path.extname(fileName).toLowerCase().replace('.', '');
  if (ext) return ext;

  // Fallback to mime type mapping
  const mimeToExt: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/heic': 'heic',
    'image/heif': 'heif',
  };

  return mimeType ? mimeToExt[mimeType] || 'jpg' : 'jpg';
}

/**
 * Parse S3 key to extract components
 * Useful for debugging and logging
 */
export function parsePhotoS3Key(s3Key: string): Partial<S3KeyComponents> | null {
  const match = s3Key.match(/^events\/([^/]+)\/(originals|previews|watermarks)\/([^/]+)\.(\w+)$/);
  if (!match) return null;

  const [, eventId, photoId, extension] = match;
  const typeFolder = match[2];
  const type = typeFolder.replace(/s$/, '') as PhotoType; // originals -> original

  return { eventId, photoId, type, extension };
}

/**
 * Parse selfie S3 key to extract customer ID
 */
export function parseSelfieS3Key(s3Key: string): Partial<SelfieKeyComponents> | null {
  const match = s3Key.match(/^customers\/([^/]+)\/selfie\.(\w+)$/);
  if (!match) return null;

  const [, customerId, extension] = match;
  return { customerId, extension };
}
