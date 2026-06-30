import { StorageService, UploadFileOptions, UploadFileResult, ImageMetadata, WatermarkOptions } from './storage.service';
import { s3Service } from '../aws/s3.service';
import { buildPhotoS3Key, buildSelfieS3Key, getFileExtension } from '../aws/s3-keys';
import { imageProcessingService } from '../image-processing.service';

/**
 * S3 Storage Service Implementation
 * Uploads files to AWS S3 instead of local filesystem
 */
export class S3StorageService extends StorageService {
  /**
   * Upload file to S3
   * Returns S3 key instead of URL (URLs generated via CloudFront)
   */
  async uploadFile(options: UploadFileOptions): Promise<UploadFileResult> {
    const { buffer, fileName, mimeType, directory } = options;

    // Determine bucket based on directory
    const bucketType = this.getBucketTypeFromDirectory(directory);
    const bucket = s3Service.getBucketName(bucketType);

    // Generate S3 key based on directory structure
    const s3Key = this.buildS3KeyFromDirectory(directory, fileName, mimeType);

    // Upload to S3
    const result = await s3Service.uploadFile({
      buffer,
      key: s3Key,
      bucket,
      contentType: mimeType,
      metadata: {
        originalFileName: fileName,
      },
    });

    return {
      filePath: result.s3Key, // Return S3 key as filePath
      fileName,
      fileSize: result.fileSize,
      url: result.s3Key, // Return S3 key (CloudFront URLs generated separately)
    };
  }

  /**
   * Delete file from S3
   */
  async deleteFile(s3Key: string): Promise<void> {
    // Determine bucket from S3 key pattern
    const bucketType = this.getBucketTypeFromS3Key(s3Key);
    const bucket = s3Service.getBucketName(bucketType);

    await s3Service.deleteFile({ key: s3Key, bucket });
  }

  /**
   * Get file URL (returns S3 key - CloudFront URLs generated separately)
   */
  getFileUrl(s3Key: string): string {
    return s3Key; // Return S3 key, not direct URL
  }

  /**
   * Check if file exists in S3
   */
  async fileExists(s3Key: string): Promise<boolean> {
    const bucketType = this.getBucketTypeFromS3Key(s3Key);
    const bucket = s3Service.getBucketName(bucketType);
    return s3Service.fileExists(s3Key, bucket);
  }

  /**
   * Download file from S3
   */
  async downloadFile(s3Key: string, bucketType: 'originals' | 'previews' | 'watermarks' | 'selfies'): Promise<Buffer> {
    const bucket = s3Service.getBucketName(bucketType);
    return s3Service.downloadFile(s3Key, bucket);
  }

  /**
   * Get image metadata via image-processing service
   */
  async getImageMetadata(buffer: Buffer): Promise<ImageMetadata> {
    return imageProcessingService.getMetadata(buffer);
  }

  /**
   * Create preview/thumbnail via image-processing service
   */
  async createPreview(buffer: Buffer, maxWidth = 1200, maxHeight = 1200): Promise<Buffer> {
    return imageProcessingService.createPreview(buffer, { maxWidth, maxHeight });
  }

  /**
   * Create watermarked preview via image-processing service
   * Uses tiled diagonal watermark pattern for production-quality protection.
   */
  async createWatermarkedPreview(buffer: Buffer, options?: WatermarkOptions): Promise<Buffer> {
    return imageProcessingService.createWatermarkedPreview(buffer, {
      text: options?.text,
      opacity: options?.opacity,
      fontSize: options?.fontSize,
    });
  }

  /**
   * Helper: Determine bucket type from directory path
   */
  private getBucketTypeFromDirectory(directory: string): 'originals' | 'previews' | 'watermarks' | 'selfies' {
    if (directory.includes('original')) return 'originals';
    if (directory.includes('preview')) return 'previews';
    if (directory.includes('watermark')) return 'watermarks';
    if (directory.includes('selfie') || directory.includes('customer')) return 'selfies';
    return 'originals'; // Default
  }

  /**
   * Helper: Determine bucket type from S3 key pattern
   */
  private getBucketTypeFromS3Key(s3Key: string): 'originals' | 'previews' | 'watermarks' | 'selfies' {
    if (s3Key.includes('/originals/')) return 'originals';
    if (s3Key.includes('/previews/')) return 'previews';
    if (s3Key.includes('/watermarks/')) return 'watermarks';
    if (s3Key.startsWith('customers/')) return 'selfies';
    return 'originals'; // Default
  }

  /**
   * Helper: Build S3 key from directory structure
   * Extracts eventId/photoId from directory path
   */
  private buildS3KeyFromDirectory(directory: string, fileName: string, mimeType: string): string {
    const extension = getFileExtension(fileName, mimeType);

    // Pattern: events/{eventId}/originals or events/{eventId}/previews
    const eventMatch = directory.match(/events\/([^/]+)/);
    if (eventMatch) {
      const eventId = eventMatch[1];
      const photoId = fileName.replace(/\.[^.]+$/, ''); // Remove extension

      if (directory.includes('original')) {
        return buildPhotoS3Key({ eventId, photoId, type: 'original', extension });
      }
      if (directory.includes('preview')) {
        return buildPhotoS3Key({ eventId, photoId, type: 'preview', extension });
      }
      if (directory.includes('watermark')) {
        return buildPhotoS3Key({ eventId, photoId, type: 'watermark', extension });
      }
    }

    // Pattern: customers/{customerId}/selfie
    const customerMatch = directory.match(/customers\/([^/]+)/);
    if (customerMatch) {
      const customerId = customerMatch[1];
      return buildSelfieS3Key({ customerId, extension });
    }

    // Fallback: use directory + filename
    return `${directory}/${fileName}`;
  }
}
