import { config } from '../config';
import { getPreviewUrl, getWatermarkUrl, isS3Key } from '../services/aws/cloudfront-urls';
import { cloudFrontSigner } from '../services/aws/cloudfront-signer';

/**
 * Photo URL Utilities
 * Handles URL generation for both local and S3 storage
 */

/**
 * Get public URL for photo preview
 * Works with both local storage URLs and S3 keys
 */
export function getPhotoPreviewUrl(urlOrKey: string | null): string {
  if (!urlOrKey) return '';

  // If using S3 storage and value is an S3 key, generate CloudFront URL
  if (config.storage.type === 's3' && isS3Key(urlOrKey)) {
    return getPreviewUrl(urlOrKey);
  }

  // Otherwise return as-is (local storage URL or already a full URL)
  return urlOrKey;
}

/**
 * Get public URL for watermarked photo
 * Works with both local storage URLs and S3 keys
 */
export function getPhotoWatermarkUrl(urlOrKey: string | null): string {
  if (!urlOrKey) return '';

  // If using S3 storage and value is an S3 key, generate CloudFront URL
  if (config.storage.type === 's3' && isS3Key(urlOrKey)) {
    return getWatermarkUrl(urlOrKey);
  }

  // Otherwise return as-is (local storage URL or already a full URL)
  return urlOrKey;
}

/**
 * Transform photo object to include CloudFront URLs
 * Adds previewUrl and watermarkUrl fields based on storage type
 */
export function transformPhotoUrls<T extends { previewS3Key?: string | null; watermarkS3Key?: string | null }>(
  photo: T
): T & { previewUrl: string; watermarkUrl: string; urlPreview: string; urlWatermark: string } {
  const previewUrl = getPhotoPreviewUrl(photo.previewS3Key || null);
  const watermarkUrl = getPhotoWatermarkUrl(photo.watermarkS3Key || null);
  return {
    ...photo,
    previewUrl,
    watermarkUrl,
    // Aliases consumed by cart / order / downloads frontend types.
    urlPreview: previewUrl,
    urlWatermark: watermarkUrl,
  };
}

/**
 * Transform array of photos to include CloudFront URLs
 */
export function transformPhotosUrls<T extends { previewS3Key?: string | null; watermarkS3Key?: string | null }>(
  photos: T[]
): Array<T & { previewUrl: string; watermarkUrl: string }> {
  return photos.map(transformPhotoUrls);
}

/**
 * Get selfie URL (for customer face profiles)
 * Works with both local storage URLs and S3 keys
 */
export function getSelfieUrl(urlOrKey: string | null): string {
  if (!urlOrKey) return '';

  // Selfies live under `customers/...` which is not publicly accessible via
  // CloudFront. Generate a short-lived signed URL so the customer can view
  // their own selfie.
  if (config.storage.type === 's3' && isS3Key(urlOrKey)) {
    if (cloudFrontSigner.isAvailable()) {
      try {
        return cloudFrontSigner.generateSignedUrl(urlOrKey);
      } catch (err) {
        console.warn('[getSelfieUrl] Failed to sign URL, falling back:', err);
        return getPreviewUrl(urlOrKey);
      }
    }
    return getPreviewUrl(urlOrKey);
  }

  // Otherwise return as-is (local storage URL or already a full URL)
  return urlOrKey;
}
