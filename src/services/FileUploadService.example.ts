/**
 * Example file upload service
 * Shows how to use the AWS S3 integration in your application
 *
 * This is a reference implementation - use as a template for your services
 */

import { PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getConfig } from '../config';
import { getS3Client, generateS3Key, buildCloudFrontUrl } from '../lib/aws';
import type { S3UploadResponse, S3FileOptions } from '../types/aws';

/**
 * File upload service
 * Handles uploading files to S3 and generating CloudFront URLs
 */
export class FileUploadService {
  /**
   * Uploads a file to S3
   * @param fileBuffer The file as a Buffer
   * @param options File upload options
   * @returns Upload response with S3 key and CloudFront URL
   */
  async uploadFile(
    fileBuffer: Buffer,
    options: S3FileOptions
  ): Promise<S3UploadResponse> {
    const { userId, bucketType, filename, mimeType, size } = options;

    // Validate file size
    const config = getConfig();
    if (size > config.uploadMaxSize) {
      throw new Error(
        `File too large. Maximum size: ${config.uploadMaxSize} bytes`
      );
    }

    // Generate safe S3 key
    const s3Key = generateS3Key(bucketType, userId, filename);

    // Get S3 bucket name from config
    const bucketName = config.s3Buckets[bucketType];
    if (!bucketName) {
      throw new Error(`S3 bucket not configured for type: ${bucketType}`);
    }

    // Get S3 client
    const s3 = getS3Client();

    try {
      // Upload file to S3
      const uploadResult = await s3.send(
        new PutObjectCommand({
          Bucket: bucketName,
          Key: s3Key,
          Body: fileBuffer,
          ContentType: mimeType,
          Metadata: {
            userId,
            uploadedAt: new Date().toISOString(),
            originalFilename: filename,
          },
          // Optional: Add server-side encryption
          ServerSideEncryption: 'AES256',
        })
      );

      // Build CloudFront URL for public access
      const cloudFrontUrl = buildCloudFrontUrl(s3Key);

      return {
        success: true,
        etag: uploadResult.ETag,
        versionId: uploadResult.VersionId,
        upload: {
          bucket: bucketName,
          key: s3Key,
          size,
          mimeType,
          url: cloudFrontUrl,
        },
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Upload failed';
      console.error(`S3 upload failed for ${s3Key}:`, message);

      throw new Error(`Failed to upload file: ${message}`);
    }
  }

  /**
   * Downloads a file from S3
   * @param s3Key The S3 object key
   * @returns File buffer
   */
  async downloadFile(s3Key: string): Promise<Buffer> {
    const config = getConfig();
    const s3 = getS3Client();

    // Determine bucket from first part of key
    // This is a simplified example - in production, you'd validate key ownership
    let bucketName: string | null = null;

    for (const [type, bucket] of Object.entries(config.s3Buckets)) {
      if (s3Key.includes(`/${type}/`)) {
        bucketName = bucket;
        break;
      }
    }

    if (!bucketName) {
      throw new Error(`Could not determine bucket for key: ${s3Key}`);
    }

    try {
      const result = await s3.send(
        new GetObjectCommand({
          Bucket: bucketName,
          Key: s3Key,
        })
      );

      // Transform streaming body to buffer
      const buffer = await result.Body?.transformToByteArray();

      if (!buffer) {
        throw new Error('No data received from S3');
      }

      return Buffer.from(buffer);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Download failed';
      console.error(`S3 download failed for ${s3Key}:`, message);

      throw new Error(`Failed to download file: ${message}`);
    }
  }

  /**
   * Gets metadata about an S3 object
   * @param s3Key The S3 object key
   * @returns Object metadata
   */
  async getObjectMetadata(s3Key: string) {
    const config = getConfig();
    const s3 = getS3Client();

    // Determine bucket (simplified)
    let bucketName: string | null = null;
    for (const [type, bucket] of Object.entries(config.s3Buckets)) {
      if (s3Key.includes(`/${type}/`)) {
        bucketName = bucket;
        break;
      }
    }

    if (!bucketName) {
      throw new Error(`Could not determine bucket for key: ${s3Key}`);
    }

    try {
      const result = await s3.send(
        new GetObjectCommand({
          Bucket: bucketName,
          Key: s3Key,
        })
      );

      const cloudFrontUrl = buildCloudFrontUrl(s3Key);

      return {
        key: s3Key,
        size: result.ContentLength,
        lastModified: result.LastModified,
        contentType: result.ContentType,
        etag: result.ETag,
        metadata: result.Metadata,
        url: cloudFrontUrl,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Metadata fetch failed';
      console.error(`Failed to get metadata for ${s3Key}:`, message);

      throw new Error(`Failed to get object metadata: ${message}`);
    }
  }
}

/**
 * Export singleton instance
 */
export const fileUploadService = new FileUploadService();
