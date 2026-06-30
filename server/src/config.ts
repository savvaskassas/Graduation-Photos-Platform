import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  database: {
    url: process.env.DATABASE_URL!,
  },
  jwt: {
    secret: process.env.JWT_SECRET!,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  cors: {
    origin: process.env.CLIENT_URL
      ? process.env.CLIENT_URL.split(',').map((s) => s.trim())
      : ['http://localhost:5173'],
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  storage: {
    type: process.env.STORAGE_TYPE || 'local',
    uploadDir: process.env.UPLOAD_DIR || 'uploads',
  },
  aws: {
    region: process.env.AWS_REGION || 'eu-central-1',
    s3: {
      buckets: {
        originals: process.env.AWS_S3_BUCKET_ORIGINALS || 'graduation-photos-originals-production',
        previews: process.env.AWS_S3_BUCKET_PREVIEWS || 'graduation-photos-previews-production',
        watermarks: process.env.AWS_S3_BUCKET_WATERMARKS || 'graduation-photos-watermarks-production',
        selfies: process.env.AWS_S3_BUCKET_SELFIES || 'graduation-photos-selfies-production',
      },
    },
    cloudfront: {
      domain: process.env.AWS_CLOUDFRONT_DOMAIN || '',
    },
  },
  cloudfront: {
    keyPairId: process.env.CLOUDFRONT_KEY_PAIR_ID || '',
    privateKeyPath: process.env.CLOUDFRONT_PRIVATE_KEY_PATH || '',
    signedUrlExpiration: parseInt(process.env.CLOUDFRONT_SIGNED_URL_EXPIRATION || '3600'), // 1 hour default
  },
  upload: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'),
    maxFilesPerUpload: parseInt(process.env.MAX_FILES_PER_UPLOAD || '20'),
  },
};
