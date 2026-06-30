import { config } from '../../config';

const MAX_FILE_SIZE = config.upload.maxFileSize;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

/**
 * Minimum face-detection confidence for a selfie to be accepted.
 * Stored on the 0–1 scale. Rekognition reports 0–100; the selfie pipeline
 * multiplies this by 100 before comparing against Rekognition's value.
 */
export const MIN_SELFIE_CONFIDENCE = 0.5;

export const validateSelfieFile = (mimetype: string, size: number): void => {
  if (!ALLOWED_MIME_TYPES.includes(mimetype)) {
    throw new Error('Invalid file type. Only JPEG, PNG, and WebP are allowed.');
  }

  if (size > MAX_FILE_SIZE) {
    throw new Error(`File size exceeds maximum allowed size of ${MAX_FILE_SIZE / 1024 / 1024}MB`);
  }
};
