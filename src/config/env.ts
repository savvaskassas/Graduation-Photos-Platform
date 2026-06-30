import dotenv from 'dotenv';
import type { AppConfig, NodeEnv } from '../types/config';

// Load environment variables from .env file
dotenv.config();

// List of required environment variables
const REQUIRED_VARS = [
  'NODE_ENV',
  'PORT',
  'DATABASE_URL',
  'JWT_SECRET',
  'AWS_REGION',
  'S3_BUCKET_ORIGINALS',
  'S3_BUCKET_PREVIEWS',
  'S3_BUCKET_WATERMARKS',
  'S3_BUCKET_SELFIES',
  'CLOUDFRONT_DOMAIN',
  'SIGNED_URL_EXPIRATION',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'CLIENT_URL',
  'UPLOAD_MAX_SIZE',
] as const;

/**
 * Validates that all required environment variables are present
 * @throws Error if any required variable is missing
 */
function validateRequired(): void {
  const missing = REQUIRED_VARS.filter((varName) => !process.env[varName]);

  if (missing.length > 0) {
    const list = missing.map((v) => `  - ${v}`).join('\n');
    throw new Error(
      `Missing required environment variables:\n${list}\n\nPlease check your .env file and ensure all variables are set.`
    );
  }
}

/**
 * Parses and validates a numeric environment variable
 * @param value The string value to parse
 * @param varName The variable name (for error messages)
 * @param options Validation options
 * @returns The parsed number
 * @throws Error if parsing fails or validation fails
 */
function parseNumber(
  value: string,
  varName: string,
  options?: { min?: number; max?: number }
): number {
  const num = parseInt(value, 10);

  if (isNaN(num)) {
    throw new Error(`${varName} must be a valid number, got: "${value}"`);
  }

  if (options?.min !== undefined && num < options.min) {
    throw new Error(`${varName} must be >= ${options.min}, got: ${num}`);
  }

  if (options?.max !== undefined && num > options.max) {
    throw new Error(`${varName} must be <= ${options.max}, got: ${num}`);
  }

  return num;
}

/**
 * Validates NODE_ENV is a recognized value
 * @param value The NODE_ENV value
 * @returns The validated NODE_ENV value
 * @throws Error if NODE_ENV is not recognized
 */
function validateNodeEnv(value: string): NodeEnv {
  const validEnvs: NodeEnv[] = ['development', 'production', 'staging', 'test'];

  if (!validEnvs.includes(value as NodeEnv)) {
    throw new Error(
      `NODE_ENV must be one of: ${validEnvs.join(', ')}, got: "${value}"`
    );
  }

  return value as NodeEnv;
}

/**
 * Parses and validates all environment variables
 * @returns Fully validated AppConfig object
 * @throws Error if any validation fails
 */
export function parseEnvironment(): AppConfig {
  // First, check all required vars are present
  validateRequired();

  // Then parse and validate each variable
  const portNum = parseNumber(process.env.PORT!, 'PORT', { min: 1, max: 65535 });
  const signedUrlExp = parseNumber(
    process.env.SIGNED_URL_EXPIRATION!,
    'SIGNED_URL_EXPIRATION',
    { min: 1 }
  );
  const uploadMax = parseNumber(process.env.UPLOAD_MAX_SIZE!, 'UPLOAD_MAX_SIZE', {
    min: 1,
  });
  const nodeEnv = validateNodeEnv(process.env.NODE_ENV!);

  const config: AppConfig = {
    env: nodeEnv,
    port: portNum,
    databaseUrl: process.env.DATABASE_URL!,
    jwtSecret: process.env.JWT_SECRET!,
    awsRegion: process.env.AWS_REGION!,
    s3Buckets: {
      originals: process.env.S3_BUCKET_ORIGINALS!,
      previews: process.env.S3_BUCKET_PREVIEWS!,
      watermarks: process.env.S3_BUCKET_WATERMARKS!,
      selfies: process.env.S3_BUCKET_SELFIES!,
    },
    cloudfrontDomain: process.env.CLOUDFRONT_DOMAIN!,
    signedUrlExpiration: signedUrlExp,
    stripe: {
      secretKey: process.env.STRIPE_SECRET_KEY!,
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
    },
    clientUrl: process.env.CLIENT_URL!,
    uploadMaxSize: uploadMax,
  };

  return config;
}
