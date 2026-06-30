# S3 Integration Layer - Implementation Summary

## Overview
Reusable S3 integration layer for Stage 2 backend, supporting uploads for event photos (originals, previews, watermarks) and customer selfies.

---

## A. New Files Created

### 1. `src/types/aws.types.ts`
**Purpose**: TypeScript type definitions for AWS operations

**Exports**:
- `S3UploadResult` - Upload response with S3 key, bucket, fileSize, etag
- `S3UploadOptions` - Upload parameters (buffer, key, bucket, contentType, metadata)
- `S3DeleteOptions` - Delete parameters (key, bucket)
- `PhotoType` - Type union: 'original' | 'preview' | 'watermark'
- `S3KeyComponents` - Components for building photo S3 keys
- `SelfieKeyComponents` - Components for building selfie S3 keys

---

### 2. `src/services/aws/s3-keys.ts`
**Purpose**: Deterministic S3 key builders with consistent naming patterns

**Key Functions**:

```typescript
buildPhotoS3Key({ eventId, photoId, type, extension })
// Returns: events/{eventId}/{type}s/{photoId}.{ext}
// Examples:
//   events/evt_123/originals/photo_456.jpg
//   events/evt_123/previews/photo_456.jpg
//   events/evt_123/watermarks/photo_456.jpg

buildSelfieS3Key({ customerId, extension })
// Returns: customers/{customerId}/selfie.{ext}
// Example: customers/usr_789/selfie.jpg

getFileExtension(fileName, mimeType?)
// Extracts extension from filename or mime type

parsePhotoS3Key(s3Key)
// Parses S3 key back to components (for debugging)

parseSelfieS3Key(s3Key)
// Parses selfie S3 key to extract customer ID
```

**S3 Key Structure**:
- Event originals: `events/{eventId}/originals/{photoId}.jpg`
- Event previews: `events/{eventId}/previews/{photoId}.jpg`
- Event watermarks: `events/{eventId}/watermarks/{photoId}.jpg`
- Customer selfies: `customers/{customerId}/selfie.jpg`

---

### 3. `src/services/aws/s3.service.ts`
**Purpose**: Core S3 service using AWS SDK v3 with IAM role authentication

**Features**:
- ✅ Uses IAM role credentials from EC2 (no hardcoded credentials)
- ✅ Automatic credential loading from instance metadata
- ✅ Server-side encryption (AES256) enabled by default
- ✅ Singleton pattern for efficient client reuse

**Methods**:

```typescript
uploadFile(options: S3UploadOptions): Promise<S3UploadResult>
// Uploads buffer to S3 with encryption

deleteFile(options: S3DeleteOptions): Promise<void>
// Deletes object from S3

fileExists(key: string, bucket: string): Promise<boolean>
// Checks if object exists in S3

getBucketName(type: 'originals' | 'previews' | 'watermarks' | 'selfies'): string
// Returns bucket name from config
```

---

### 4. `src/services/storage/s3-storage.service.ts`
**Purpose**: S3 implementation of abstract StorageService interface

**Features**:
- ✅ Implements all StorageService abstract methods
- ✅ Automatic bucket selection based on directory/key pattern
- ✅ Returns S3 keys instead of direct URLs (CloudFront URLs generated separately)
- ✅ Image processing with sharp (metadata, previews, watermarks)

**Methods**:

```typescript
uploadFile(options: UploadFileOptions): Promise<UploadFileResult>
// Uploads to appropriate S3 bucket, returns S3 key

deleteFile(s3Key: string): Promise<void>
// Deletes from S3

getFileUrl(s3Key: string): string
// Returns S3 key (CloudFront URLs generated separately)

fileExists(s3Key: string): Promise<boolean>
// Checks existence in S3

getImageMetadata(buffer: Buffer): Promise<ImageMetadata>
// Extracts width, height, format, size

createPreview(buffer: Buffer, maxWidth?, maxHeight?): Promise<Buffer>
// Creates resized preview (default 1200x1200)

createWatermarkedPreview(buffer: Buffer, options?): Promise<Buffer>
// Creates preview with watermark overlay
```

**Bucket Selection Logic**:
- Directory contains "original" → originals bucket
- Directory contains "preview" → previews bucket
- Directory contains "watermark" → watermarks bucket
- Directory contains "selfie" or "customer" → selfies bucket

---

## B. Files Updated

### 1. `src/config.ts`
**Added**: AWS configuration section

```typescript
aws: {
  region: process.env.AWS_REGION || 'eu-central-1',
  s3: {
    buckets: {
      originals: process.env.AWS_S3_BUCKET_ORIGINALS || 'graduation-photos-originals',
      previews: process.env.AWS_S3_BUCKET_PREVIEWS || 'graduation-photos-previews',
      watermarks: process.env.AWS_S3_BUCKET_WATERMARKS || 'graduation-photos-watermarks',
      selfies: process.env.AWS_S3_BUCKET_SELFIES || 'graduation-photos-selfies',
    },
  },
  cloudfront: {
    domain: process.env.AWS_CLOUDFRONT_DOMAIN || '',
    previewsDistributionId: process.env.AWS_CLOUDFRONT_PREVIEWS_DISTRIBUTION_ID || '',
    watermarksDistributionId: process.env.AWS_CLOUDFRONT_WATERMARKS_DISTRIBUTION_ID || '',
    originalsDistributionId: process.env.AWS_CLOUDFRONT_ORIGINALS_DISTRIBUTION_ID || '',
  },
}
```

---

### 2. `src/services/storage/index.ts`
**Added**: S3 storage case in factory pattern

```typescript
case 's3':
  storageService = new S3StorageService();
  break;
```

**Usage**: Set `STORAGE_TYPE=s3` in .env to enable S3 storage

---

### 3. `package.json`
**Added**: AWS SDK v3 dependencies

```json
"@aws-sdk/client-cloudfront": "^3.515.0",
"@aws-sdk/client-s3": "^3.515.0",
"@aws-sdk/cloudfront-signer": "^3.515.0"
```

**Installation**: Run `npm install` to install new dependencies

---

### 4. `.env.example`
**Added**: AWS environment variables

```bash
# AWS Configuration (for S3 storage)
AWS_REGION=eu-central-1
AWS_S3_BUCKET_ORIGINALS=graduation-photos-originals
AWS_S3_BUCKET_PREVIEWS=graduation-photos-previews
AWS_S3_BUCKET_WATERMARKS=graduation-photos-watermarks
AWS_S3_BUCKET_SELFIES=graduation-photos-selfies

# AWS CloudFront (for CDN)
AWS_CLOUDFRONT_DOMAIN=d3rpiudmq0drd6.cloudfront.net
AWS_CLOUDFRONT_PREVIEWS_DISTRIBUTION_ID=E8EC85HTB4IE0
AWS_CLOUDFRONT_WATERMARKS_DISTRIBUTION_ID=E8EC85HTB4IE0
AWS_CLOUDFRONT_ORIGINALS_DISTRIBUTION_ID=E8EC85HTB4IE0
```

---

## C. Architecture Alignment

### Consistent with Existing Backend Structure

✅ **Abstract Interface Pattern**: S3StorageService implements existing StorageService abstract class

✅ **Factory Pattern**: Storage service factory in `storage/index.ts` selects implementation based on `STORAGE_TYPE` env var

✅ **Config Centralization**: All AWS config in `src/config.ts` following existing pattern

✅ **Type Safety**: Full TypeScript types in `types/aws.types.ts`

✅ **Service Layer Separation**: 
- `aws/s3.service.ts` - Low-level S3 operations
- `aws/s3-keys.ts` - Key generation utilities
- `storage/s3-storage.service.ts` - High-level storage abstraction

✅ **No Breaking Changes**: Existing code continues to work with `STORAGE_TYPE=local`

---

## D. Security Features

✅ **IAM Role Authentication**: Uses EC2 instance IAM role (no hardcoded credentials)

✅ **Server-Side Encryption**: AES256 encryption enabled on all uploads

✅ **No Direct S3 URLs**: Returns S3 keys only (CloudFront URLs generated separately)

✅ **Bucket Isolation**: Separate buckets for originals, previews, watermarks, selfies

---

## E. Usage Examples

### Enable S3 Storage

```bash
# In .env file
STORAGE_TYPE=s3
AWS_REGION=eu-central-1
AWS_S3_BUCKET_ORIGINALS=graduation-photos-originals
AWS_S3_BUCKET_PREVIEWS=graduation-photos-previews
AWS_S3_BUCKET_WATERMARKS=graduation-photos-watermarks
AWS_S3_BUCKET_SELFIES=graduation-photos-selfies
```

### Upload Photo to S3

```typescript
import storageService from './services/storage';

// Upload original photo
const result = await storageService.uploadFile({
  buffer: photoBuffer,
  fileName: 'photo_123.jpg',
  mimeType: 'image/jpeg',
  directory: `events/${eventId}/originals`,
});

// result.filePath = "events/evt_123/originals/photo_123.jpg" (S3 key)
// result.fileSize = 1234567
```

### Upload Customer Selfie

```typescript
const result = await storageService.uploadFile({
  buffer: selfieBuffer,
  fileName: 'selfie.jpg',
  mimeType: 'image/jpeg',
  directory: `customers/${customerId}`,
});

// result.filePath = "customers/usr_789/selfie.jpg" (S3 key)
```

### Create Watermarked Preview

```typescript
const watermarkedBuffer = await storageService.createWatermarkedPreview(
  originalBuffer,
  {
    text: '© Graduation Photos 2024',
    opacity: 0.3,
    fontSize: 48,
  }
);

const result = await storageService.uploadFile({
  buffer: watermarkedBuffer,
  fileName: 'photo_123.jpg',
  mimeType: 'image/jpeg',
  directory: `events/${eventId}/watermarks`,
});
```

---

## F. Next Steps

### Immediate (Required for Stage 2)

1. **Install Dependencies**:
   ```bash
   cd server
   npm install
   ```

2. **Update .env on EC2**:
   ```bash
   STORAGE_TYPE=s3
   AWS_REGION=eu-central-1
   AWS_S3_BUCKET_ORIGINALS=graduation-photos-originals
   AWS_S3_BUCKET_PREVIEWS=graduation-photos-previews
   AWS_S3_BUCKET_WATERMARKS=graduation-photos-watermarks
   AWS_S3_BUCKET_SELFIES=graduation-photos-selfies
   AWS_CLOUDFRONT_DOMAIN=d3rpiudmq0drd6.cloudfront.net
   ```

3. **Verify IAM Role**: Ensure EC2 instance has S3 access via IAM role

### Next Phase (CloudFront Integration)

4. **CloudFront URL Helpers**: Generate public URLs for previews/watermarks
5. **CloudFront Signed URLs**: Generate signed URLs for paid original downloads
6. **Update Controllers**: Return CloudFront URLs instead of S3 keys to clients

---

## G. Testing Checklist

- [ ] Install AWS SDK dependencies
- [ ] Update .env with AWS configuration
- [ ] Test photo upload to S3 originals bucket
- [ ] Test preview generation and upload to previews bucket
- [ ] Test watermark generation and upload to watermarks bucket
- [ ] Test selfie upload to selfies bucket
- [ ] Verify S3 keys follow correct naming pattern
- [ ] Verify server-side encryption enabled
- [ ] Test file deletion from S3
- [ ] Test fileExists check

---

**Status**: ✅ S3 Integration Layer Complete

**Ready for**: CloudFront URL generation and photo upload controller updates
