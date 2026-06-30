import { getSignedUrl } from '@aws-sdk/cloudfront-signer';
import { readFileSync } from 'fs';
import { config } from '../../config';

/**
 * CloudFront Signed URL Service
 * Generates time-limited signed URLs for private original photo downloads
 */
class CloudFrontSignerService {
  private privateKey: string | null = null;
  private isInitialized = false;

  constructor() {
    this.initialize();
  }

  /**
   * Initialize service by loading private key
   */
  private initialize(): void {
    // Skip initialization if CloudFront signing not configured
    if (!config.cloudfront.keyPairId || !config.cloudfront.privateKeyPath) {
      console.warn('CloudFront signing not configured. Signed URLs will not be available.');
      return;
    }

    try {
      this.privateKey = readFileSync(config.cloudfront.privateKeyPath, 'utf8');
      this.isInitialized = true;
      console.log('CloudFront signer initialized successfully');
    } catch (error: any) {
      console.error('Failed to load CloudFront private key:', error.message);
      console.warn('Signed URLs will not be available');
    }
  }

  /**
   * Check if signing is available
   */
  isAvailable(): boolean {
    return this.isInitialized && this.privateKey !== null;
  }

  /**
   * Generate signed URL for original photo download
   * 
   * @param s3Key - S3 key of the original photo (e.g., "events/evt_123/originals/photo_456.jpg")
   * @param expirationSeconds - URL expiration time in seconds (default from config)
   * @returns Signed CloudFront URL
   */
  generateSignedUrl(s3Key: string, expirationSeconds?: number): string {
    if (!this.isAvailable()) {
      throw new Error('CloudFront signing not available. Check configuration.');
    }

    const expiration = expirationSeconds || config.cloudfront.signedUrlExpiration;
    const expirationTime = new Date(Date.now() + expiration * 1000);

    // Build CloudFront URL for original
    const url = `https://${config.aws.cloudfront.domain}/${s3Key}`;

    return getSignedUrl({
      url,
      keyPairId: config.cloudfront.keyPairId!,
      privateKey: this.privateKey!,
      dateLessThan: expirationTime.toISOString(),
    });
  }

  /**
   * Generate signed URLs for multiple photos
   */
  generateSignedUrls(s3Keys: string[], expirationSeconds?: number): string[] {
    return s3Keys.map(key => this.generateSignedUrl(key, expirationSeconds));
  }

  /**
   * Get expiration time for signed URL
   */
  getExpirationTime(expirationSeconds?: number): Date {
    const expiration = expirationSeconds || config.cloudfront.signedUrlExpiration;
    return new Date(Date.now() + expiration * 1000);
  }
}

// Export singleton instance
export const cloudFrontSigner = new CloudFrontSignerService();
