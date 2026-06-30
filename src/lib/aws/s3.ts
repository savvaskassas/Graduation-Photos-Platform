import { S3Client } from '@aws-sdk/client-s3';
import { getConfig } from '../config';

/**
 * Singleton S3Client instance
 * Uses IAM role on EC2 for credentials (no explicit credentials needed)
 * AWS SDK v3 automatically detects credentials from:
 * - EC2 instance IAM role
 * - Environment variables (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)
 * - ~/.aws/credentials file
 * - ~/.aws/config file
 */
let s3Client: S3Client | null = null;

/**
 * Gets or creates the S3Client singleton
 * @returns Initialized S3Client instance
 */
export function getS3Client(): S3Client {
  if (!s3Client) {
    const config = getConfig();

    s3Client = new S3Client({
      region: config.awsRegion,
      // Additional configuration can be added here:
      // - maxAttempts: 3,
      // - requestHandler customization
      // - logging
    });
  }

  return s3Client;
}

/**
 * Disconnects the S3Client
 * Call this during application shutdown if needed
 */
export async function disconnectS3(): Promise<void> {
  if (s3Client) {
    s3Client.destroy();
    s3Client = null;
  }
}

export default getS3Client;
