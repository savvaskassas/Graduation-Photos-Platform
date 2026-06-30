import { config } from '../../config';

/**
 * CloudFront URL Helper Service
 * Generates public CloudFront URLs for previews and watermarks
 * Originals remain private (accessed via signed URLs only)
 */

/**
 * Generate CloudFront URL for preview image
 * Previews are publicly accessible via CloudFront
 */
export function getPreviewUrl(s3Key: string): string {
  if (!s3Key) return '';
  
  const domain = config.aws.cloudfront.domain;
  if (!domain) {
    console.warn('CloudFront domain not configured, returning S3 key');
    return s3Key;
  }

  // Remove leading slash if present
  const cleanKey = s3Key.startsWith('/') ? s3Key.slice(1) : s3Key;
  
  return `https://${domain}/${cleanKey}`;
}

/**
 * Generate CloudFront URL for watermarked image
 * Watermarks are publicly accessible via CloudFront
 */
export function getWatermarkUrl(s3Key: string): string {
  if (!s3Key) return '';
  
  const domain = config.aws.cloudfront.domain;
  if (!domain) {
    console.warn('CloudFront domain not configured, returning S3 key');
    return s3Key;
  }

  // Remove leading slash if present
  const cleanKey = s3Key.startsWith('/') ? s3Key.slice(1) : s3Key;
  
  return `https://${domain}/${cleanKey}`;
}

/**
 * Check if a URL is already a CloudFront URL
 */
export function isCloudFrontUrl(url: string): boolean {
  if (!url) return false;
  const domain = config.aws.cloudfront.domain;
  return domain ? url.includes(domain) : false;
}

/**
 * Check if a string is an S3 key (not a full URL)
 */
export function isS3Key(value: string): boolean {
  if (!value) return false;
  // S3 keys don't start with http:// or https://
  return !value.startsWith('http://') && !value.startsWith('https://');
}

/**
 * Extract S3 key from CloudFront URL
 * Useful for reverse operations
 */
export function extractS3KeyFromUrl(url: string): string {
  if (!url) return '';
  
  const domain = config.aws.cloudfront.domain;
  if (!domain || !url.includes(domain)) {
    return url; // Not a CloudFront URL, return as-is
  }

  // Extract path after domain
  const urlObj = new URL(url);
  return urlObj.pathname.startsWith('/') ? urlObj.pathname.slice(1) : urlObj.pathname;
}
