import { S3Client, PutObjectCommand, DeleteObjectCommand, HeadObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { config } from '../../config';
import { S3UploadOptions, S3UploadResult, S3DeleteOptions } from '../../types/aws.types';

/**
 * S3 Service using AWS SDK v3
 * Uses IAM role credentials from EC2 instance (no hardcoded credentials)
 */
class S3Service {
  private client: S3Client;

  constructor() {
    // Initialize S3 client with IAM role credentials
    // On EC2, credentials are automatically loaded from instance metadata
    this.client = new S3Client({
      region: config.aws.region,
    });
  }

  /**
   * Upload file to S3
   */
  async uploadFile(options: S3UploadOptions): Promise<S3UploadResult> {
    const { buffer, key, bucket, contentType, metadata } = options;

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      Metadata: metadata,
      ServerSideEncryption: 'AES256', // Enable encryption at rest
    });

    const response = await this.client.send(command);

    return {
      s3Key: key,
      bucket,
      fileSize: buffer.length,
      etag: response.ETag,
    };
  }

  /**
   * Delete file from S3
   */
  async deleteFile(options: S3DeleteOptions): Promise<void> {
    const { key, bucket } = options;

    const command = new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    });

    await this.client.send(command);
  }

  /**
   * Check if file exists in S3
   */
  async fileExists(key: string, bucket: string): Promise<boolean> {
    try {
      const command = new HeadObjectCommand({
        Bucket: bucket,
        Key: key,
      });
      await this.client.send(command);
      return true;
    } catch (error: any) {
      if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
        return false;
      }
      throw error;
    }
  }

  /**
   * Download file from S3
   */
  async downloadFile(key: string, bucket: string): Promise<Buffer> {
    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    });

    const response = await this.client.send(command);
    
    // Convert stream to buffer
    const chunks: Uint8Array[] = [];
    for await (const chunk of response.Body as any) {
      chunks.push(chunk);
    }
    
    return Buffer.concat(chunks);
  }

  /**
   * Get bucket name by type
   */
  getBucketName(type: 'originals' | 'previews' | 'watermarks' | 'selfies'): string {
    switch (type) {
      case 'originals':
        return config.aws.s3.buckets.originals;
      case 'previews':
        return config.aws.s3.buckets.previews;
      case 'watermarks':
        return config.aws.s3.buckets.watermarks;
      case 'selfies':
        return config.aws.s3.buckets.selfies;
      default:
        throw new Error(`Unknown bucket type: ${type}`);
    }
  }
}

// Export singleton instance
export const s3Service = new S3Service();
