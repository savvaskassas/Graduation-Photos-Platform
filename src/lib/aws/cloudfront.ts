import { getConfig } from '../config';

/**
 * CloudFront URL builder for constructing preview and download URLs
 * Uses CloudFront distribution for better performance and caching
 */

/**
 * Builds a CloudFront preview URL for an S3 object
 * Uses the configured CloudFront domain to serve files
 *
 * Examples:
 * - buildCloudFrontUrl('2024-03/originals/user123/uuid.jpg') =>
 *   'https://d123abc.cloudfront.net/2024-03/originals/user123/uuid.jpg'
 *
 * @param s3Key The S3 object key
 * @returns CloudFront URL
 * @throws Error if CloudFront domain is not configured
 */
export function buildCloudFrontUrl(s3Key: string): string {
  const config = getConfig();
  const domain = config.cloudfrontDomain.replace(/\/$/, ''); // Remove trailing slash if present

  if (!domain) {
    throw new Error('CloudFront domain not configured');
  }

  // Ensure the key is properly encoded for URL
  const encodedKey = encodeURI(s3Key);

  return `${domain}/${encodedKey}`;
}

/**
 * Validates if a CloudFront URL is valid
 * @param url The URL to validate
 * @returns true if valid, false otherwise
 */
export function isValidCloudFrontUrl(url: string): boolean {
  try {
    const parsedUrl = new URL(url);
    const config = getConfig();
    const domain = config.cloudfrontDomain.replace(/\/$/, '');

    return parsedUrl.origin === domain;
  } catch {
    return false;
  }
}

/**
 * Extracts the S3 key from a CloudFront URL
 * Reverse operation of buildCloudFrontUrl
 *
 * @param cloudFrontUrl The CloudFront URL
 * @returns The S3 key or null if URL is invalid
 */
export function extractS3KeyFromUrl(cloudFrontUrl: string): string | null {
  try {
    const config = getConfig();
    const domain = config.cloudfrontDomain.replace(/\/$/, '');
    const url = new URL(cloudFrontUrl);

    if (url.origin !== domain) {
      return null;
    }

    // Pathname starts with /, so remove it
    const key = decodeURI(url.pathname.substring(1));
    return key || null;
  } catch {
    return null;
  }
}

/**
 * Type for URL generation options
 * Can be extended for signed URLs, custom headers, etc.
 */
export interface CloudFrontUrlOptions {
  /**
   * Optional cache-busting parameter
   * Example: '?v=123' ensures fresh content
   */
  cacheBust?: string;

  /**
   * Optional query parameters to append
   * Example: { w: '300', h: '300' } for image resize
   */
  params?: Record<string, string>;
}

/**
 * Builds a CloudFront URL with optional parameters
 * Extends buildCloudFrontUrl with query parameters and cache busting
 *
 * @param s3Key The S3 object key
 * @param options URL generation options
 * @returns CloudFront URL with parameters
 */
export function buildCloudFrontUrlWithOptions(
  s3Key: string,
  options?: CloudFrontUrlOptions
): string {
  let url = buildCloudFrontUrl(s3Key);

  // Add cache-busting parameter if provided
  if (options?.cacheBust) {
    url += `?v=${encodeURIComponent(options.cacheBust)}`;
  }

  // Add custom parameters if provided
  if (options?.params && Object.keys(options.params).length > 0) {
    const separator = options?.cacheBust ? '&' : '?';
    const queryString = Object.entries(options.params)
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
      .join('&');
    url += `${separator}${queryString}`;
  }

  return url;
}

/**
 * Placeholder for future signed URLs implementation
 * Will be used to generate time-limited URLs with CloudFront signed cookies or query string auth
 * This is a static method signature for future implementation
 *
 * @param s3Key The S3 object key
 * @param expirationSeconds How long the URL should be valid (default from config)
 * @returns Promise<string> - signed CloudFront URL
 */
export async function buildSignedCloudFrontUrl(
  _s3Key: string,
  _expirationSeconds?: number
): Promise<string> {
  throw new Error(
    'Signed URLs not yet implemented. Use buildCloudFrontUrl() for public access.'
  );
}

/**
 * Helper to get CloudFront domain configuration
 * Useful for validation and setup
 *
 * @returns CloudFront domain from config
 */
export function getCloudFrontDomain(): string {
  const config = getConfig();
  return config.cloudfrontDomain;
}
