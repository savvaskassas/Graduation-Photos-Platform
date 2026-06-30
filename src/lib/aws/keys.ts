/**
 * S3 bucket types supported by the application
 */
export type S3BucketType = 'originals' | 'previews' | 'watermarks' | 'selfies';

/**
 * Validates a bucket type is supported
 * @param bucket The bucket type to validate
 * @returns true if valid, false otherwise
 */
export function isValidBucketType(bucket: unknown): bucket is S3BucketType {
  return ['originals', 'previews', 'watermarks', 'selfies'].includes(
    bucket as string
  );
}

/**
 * Generates a safe S3 object key
 * - Uses UUID v4 for uniqueness
 * - Sanitizes filename to prevent issues
 * - Uses ISO timestamp for organization
 * - Creates logical folder structure
 *
 * Examples:
 * - generateS3Key('originals', 'user123', 'photo.jpg') =>
 *   '2024-03/originals/user123/uuid-uuid-uuid.jpg'
 * - generateS3Key('selfies', 'user456', 'selfie.png') =>
 *   '2024-03/selfies/user456/uuid-uuid-uuid.png'
 *
 * @param bucketType The bucket type
 * @param userId The user ID
 * @param filename Original filename (extension extracted)
 * @returns Safe S3 object key
 */
export function generateS3Key(
  bucketType: S3BucketType,
  userId: string,
  filename: string
): string {
  // Validate inputs
  if (!isValidBucketType(bucketType)) {
    throw new Error(`Invalid bucket type: ${bucketType}`);
  }

  if (!userId || userId.length === 0) {
    throw new Error('userId cannot be empty');
  }

  if (!filename || filename.length === 0) {
    throw new Error('filename cannot be empty');
  }

  // Extract file extension from original filename
  const extensionMatch = filename.match(/\.[^.]+$/);
  const extension = extensionMatch ? extensionMatch[0].toLowerCase() : '';

  // Validate extension is safe (allow common image/document types)
  const allowedExtensions = [
    '.jpg',
    '.jpeg',
    '.png',
    '.gif',
    '.webp',
    '.pdf',
    '.doc',
    '.docx',
  ];

  if (extension && !allowedExtensions.includes(extension)) {
    throw new Error(
      `File extension not allowed: ${extension}. Allowed: ${allowedExtensions.join(', ')}`
    );
  }

  // Generate UUID v4 for uniqueness
  const uuid = generateUUID();

  // Get current date in YYYY-MM format for organization
  const now = new Date();
  const dateFolder = now.toISOString().split('T')[0].slice(0, 7); // 2024-03

  // Build key with folder structure: YYYY-MM/bucketType/userId/uuid.ext
  const key = `${dateFolder}/${bucketType}/${sanitizeUserId(userId)}/${uuid}${extension}`;

  return key;
}

/**
 * Extracts the file extension from a filename
 * @param filename The filename
 * @returns The extension including the dot, e.g., ".jpg"
 */
export function getFileExtension(filename: string): string {
  const match = filename.match(/\.[^.]+$/);
  return match ? match[0].toLowerCase() : '';
}

/**
 * Sanitizes a user ID for safe use in S3 keys
 * - Removes special characters
 * - Converts to lowercase
 * - Replaces spaces with hyphens
 * - Limits to alphanumeric, hyphens, and underscores
 *
 * @param userId The user ID to sanitize
 * @returns Sanitized user ID
 */
function sanitizeUserId(userId: string): string {
  return userId
    .toLowerCase()
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/[^a-z0-9\-_]/g, '') // Remove special characters
    .substring(0, 128); // Limit length to prevent excessively long keys
}

/**
 * Generates a UUID v4 string
 * @returns UUID v4 string without hyphens
 */
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Parses an S3 key to extract components
 * Reverse of generateS3Key for analysis/debugging
 *
 * @param key The S3 key to parse
 * @returns Parsed components or null if key format is invalid
 */
export function parseS3Key(
  key: string
): {
  dateFolder: string;
  bucketType: S3BucketType;
  userId: string;
  uuid: string;
  extension: string;
} | null {
  // Expected format: YYYY-MM/bucketType/userId/uuid.ext
  const match = key.match(
    /^(\d{4}-\d{2})\/([^/]+)\/([^/]+)\/([^/]+)(\.[^.]+)?$/
  );

  if (!match) {
    return null;
  }

  const [, dateFolder, bucketType, userId, uuid, extension] = match;

  if (!isValidBucketType(bucketType)) {
    return null;
  }

  return {
    dateFolder,
    bucketType,
    userId,
    uuid,
    extension: extension || '',
  };
}
