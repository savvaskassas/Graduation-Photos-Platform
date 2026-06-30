import type { S3BucketType } from '../lib/aws/keys';

/**
 * S3 upload metadata and response
 */
export interface S3UploadInfo {
  /**
   * S3 bucket name to upload to
   */
  bucket: string;

  /**
   * S3 object key (path)
   */
  key: string;

  /**
   * File size in bytes
   */
  size: number;

  /**
   * MIME type of the file
   */
  mimeType: string;

  /**
   * CloudFront URL for accessing the file
   */
  url: string;
}

/**
 * S3 upload response metadata
 */
export interface S3UploadResponse {
  /**
   * ETag of uploaded object
   */
  etag?: string;

  /**
   * Version ID if versioning is enabled
   */
  versionId?: string;

  /**
   * Whether upload was successful
   */
  success: boolean;

  /**
   * Upload information
   */
  upload: S3UploadInfo;
}

/**
 * S3 file request options
 */
export interface S3FileOptions {
  /**
   * The user ID uploading/downloading the file
   */
  userId: string;

  /**
   * The bucket type to use
   */
  bucketType: S3BucketType;

  /**
   * Original filename (used for extension)
   */
  filename: string;

  /**
   * File MIME type
   */
  mimeType: string;

  /**
   * File size in bytes
   */
  size: number;
}

/**
 * CloudFront signed URL options
 */
export interface SignedUrlOptions {
  /**
   * How long the URL is valid for, in seconds
   */
  expirationSeconds?: number;

  /**
   * IP address to restrict access to (optional)
   */
  ipAddress?: string;
}

/**
 * Error response for AWS operations
 */
export interface AWSError {
  /**
   * Error code (e.g., 'NoSuchBucket', 'AccessDenied')
   */
  code: string;

  /**
   * Human-readable error message
   */
  message: string;

  /**
   * HTTP status code
   */
  statusCode: number;

  /**
   * Original error for debugging
   */
  originalError?: Error;
}

/**
 * S3 object metadata
 */
export interface S3ObjectMetadata {
  /**
   * S3 key
   */
  key: string;

  /**
   * Size in bytes
   */
  size: number;

  /**
   * Last modified timestamp
   */
  lastModified: Date;

  /**
   * ETag
   */
  etag?: string;

  /**
   * Content type
   */
  contentType?: string;

  /**
   * CloudFront URL
   */
  url: string;
}

/**
 * List objects response
 */
export interface ListObjectsResponse {
  /**
   * List of objects
   */
  objects: S3ObjectMetadata[];

  /**
   * Continuation token for pagination
   */
  continuationToken?: string;

  /**
   * Whether there are more results
   */
  isTruncated: boolean;
}
