/**
 * AWS S3 Upload Result
 */
export interface S3UploadResult {
  s3Key: string;
  bucket: string;
  fileSize: number;
  etag?: string;
}

/**
 * S3 Upload Options
 */
export interface S3UploadOptions {
  buffer: Buffer;
  key: string;
  bucket: string;
  contentType: string;
  metadata?: Record<string, string>;
}

/**
 * S3 Delete Options
 */
export interface S3DeleteOptions {
  key: string;
  bucket: string;
}

/**
 * Photo Type for S3 Key Generation
 */
export type PhotoType = 'original' | 'preview' | 'watermark';

/**
 * S3 Key Components
 */
export interface S3KeyComponents {
  eventId: string;
  photoId: string;
  type: PhotoType;
  extension: string;
}

/**
 * Customer Selfie Key Components
 */
export interface SelfieKeyComponents {
  customerId: string;
  extension: string;
}
