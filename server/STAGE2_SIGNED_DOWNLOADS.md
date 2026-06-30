# Stage 2 Signed Original Download Service - Implementation Summary

## Overview
Production-ready signed download service for private original photos using CloudFront signed URLs with time-limited access.

---

## A. Files Created

### 1. `src/types/downloads.types.ts`
**Purpose**: TypeScript types for download operations

**Exports**:
```typescript
interface SignedDownloadUrl {
  downloadUrl: string;    // CloudFront signed URL
  expiresAt: Date;        // Expiration timestamp
  expiresIn: number;      // Seconds until expiration
}

interface DownloadTokenWithUrl {
  token: string;
  expiresAt: Date;
  signedUrl: string;
  photo: { id, fileName, fileSize, width, height };
}
```

---

### 2. `src/services/aws/cloudfront-signer.ts`
**Purpose**: CloudFront signed URL generation service

**Key Features**:
- ✅ Singleton pattern for efficient private key loading
- ✅ Lazy initialization (loads key on first use)
- ✅ Graceful degradation if signing not configured
- ✅ Configurable expiration time
- ✅ Batch URL generation support

**Methods**:
```typescript
cloudFrontSigner.isAvailable(): boolean
// Check if signing is configured and available

cloudFrontSigner.generateSignedUrl(s3Key: string, expirationSeconds?: number): string
// Generate signed URL for single photo

cloudFrontSigner.generateSignedUrls(s3Keys: string[], expirationSeconds?: number): string[]
// Generate signed URLs for multiple photos

cloudFrontSigner.getExpirationTime(expirationSeconds?: number): Date
// Get expiration timestamp
```

**Security**:
- Private key loaded once at startup
- Private key never exposed in logs or responses
- Configurable expiration (default 1 hour)
- Uses AWS SDK's official signing implementation

---

## B. Files Updated

### 1. `src/config.ts`
**Added**: CloudFront signing configuration

```typescript
cloudfront: {
  keyPairId: process.env.CLOUDFRONT_KEY_PAIR_ID || '',
  privateKeyPath: process.env.CLOUDFRONT_PRIVATE_KEY_PATH || '',
  signedUrlExpiration: parseInt(process.env.SIGNED_URL_EXPIRATION || '3600'),
}
```

---

### 2. `.env.example`
**Added**: CloudFront signing environment variables

```bash
# CloudFront Signed URLs (for private original downloads)
CLOUDFRONT_KEY_PAIR_ID=K1234567890ABC
CLOUDFRONT_PRIVATE_KEY_PATH=/home/ubuntu/app/cloudfront-private-key.pem
SIGNED_URL_EXPIRATION=3600  # 1 hour in seconds
```

---

### 3. `src/modules/downloads/downloads.service.ts`
**Added**: `generateSignedDownloadUrl` method

**Flow**:
1. Verify customer has access to photo (via paid order)
2. Fetch photo with originalS3Key
3. Generate CloudFront signed URL
4. Return URL with expiration info

**Authorization Logic** (Separate from Signing):
- `canAccessPhoto()` - Checks if customer purchased photo
- Supports individual photo purchases
- Supports full gallery purchases
- Verifies order status is PAID

---

### 4. `src/modules/downloads/downloads.controller.ts`
**Added**: `generateSignedDownloadUrl` controller

**Changes**:
- New endpoint for signed URL generation
- Fixed AuthRequest types (userId instead of id)
- Marked legacy token-based methods as deprecated

---

### 5. `src/modules/downloads/downloads.routes.ts`
**Added**: New signed URL route

```typescript
POST /api/downloads/photo/:photoId/signed-url
// Generate signed CloudFront URL (customer only)
```

**Existing Routes** (Marked as deprecated):
```typescript
POST /api/downloads/photo/:photoId/link  // Legacy token-based
GET /api/downloads/access/:token         // Legacy download
```

---

### 6. `package.json`
**Verified**: `@aws-sdk/cloudfront-signer` dependency already present

---

## C. Configuration & Environment

### Required Environment Variables:

```bash
# CloudFront Domain (already configured)
AWS_CLOUDFRONT_DOMAIN=d3rpiudmq0drd6.cloudfront.net

# CloudFront Signing (NEW)
CLOUDFRONT_KEY_PAIR_ID=K1234567890ABC
CLOUDFRONT_PRIVATE_KEY_PATH=/home/ubuntu/app/cloudfront-private-key.pem
SIGNED_URL_EXPIRATION=3600
```

### Private Key Setup:

1. **Generate Key Pair** (on local machine):
```bash
openssl genrsa -out cloudfront-private-key.pem 2048
openssl rsa -pubout -in cloudfront-private-key.pem -out cloudfront-public-key.pem
```

2. **Add Public Key to Terraform** (terraform.tfvars):
```hcl
cloudfront_public_key = <<-EOT
-----BEGIN PUBLIC KEY-----
[your public key content]
-----END PUBLIC KEY-----
EOT
```

3. **Deploy Infrastructure**:
```bash
cd infrastructure/terraform
terraform apply
# Note the output: cloudfront_key_pair_id
```

4. **Upload Private Key to EC2**:
```bash
scp -i ~/.ssh/graduation-photos-key.pem \
    cloudfront-private-key.pem \
    ubuntu@EC2_IP:/home/ubuntu/app/cloudfront-private-key.pem

ssh -i ~/.ssh/graduation-photos-key.pem ubuntu@EC2_IP \
    'chmod 600 /home/ubuntu/app/cloudfront-private-key.pem'
```

5. **Update .env on EC2**:
```bash
CLOUDFRONT_KEY_PAIR_ID=K1234567890ABC  # From terraform output
CLOUDFRONT_PRIVATE_KEY_PATH=/home/ubuntu/app/cloudfront-private-key.pem
SIGNED_URL_EXPIRATION=3600
```

---

## D. Example Service Usage

### 1. Generate Signed URL for Customer

```typescript
import { downloadsService } from './modules/downloads/downloads.service';

// In your controller/service
async function handleDownloadRequest(customerId: string, photoId: string) {
  try {
    const result = await downloadsService.generateSignedDownloadUrl(customerId, photoId);
    
    return {
      downloadUrl: result.downloadUrl,  // CloudFront signed URL
      expiresAt: result.expiresAt,      // 2024-01-15T11:30:00.000Z
      expiresIn: result.expiresIn,      // 3600 (seconds)
    };
  } catch (error) {
    // Handle errors: no access, photo not found, etc.
    throw error;
  }
}
```

### 2. Direct CloudFront Signer Usage

```typescript
import { cloudFrontSigner } from './services/aws/cloudfront-signer';

// Check if signing is available
if (!cloudFrontSigner.isAvailable()) {
  throw new Error('CloudFront signing not configured');
}

// Generate signed URL for S3 key
const s3Key = 'events/evt_123/originals/photo_456.jpg';
const signedUrl = cloudFrontSigner.generateSignedUrl(s3Key);

// Generate with custom expiration (30 minutes)
const shortLivedUrl = cloudFrontSigner.generateSignedUrl(s3Key, 1800);

// Batch generation
const s3Keys = ['events/evt_123/originals/photo_1.jpg', 'events/evt_123/originals/photo_2.jpg'];
const signedUrls = cloudFrontSigner.generateSignedUrls(s3Keys);
```

### 3. In Order Completion Handler

```typescript
import { downloadsService } from './modules/downloads/downloads.service';

async function handleOrderPaid(orderId: string, customerId: string) {
  // Get all photos in the order
  const photos = await downloadsService.getOrderDownloads(customerId, orderId);
  
  // Generate signed URLs for all photos
  const downloadLinks = await Promise.all(
    photos.map(photo => 
      downloadsService.generateSignedDownloadUrl(customerId, photo.id)
    )
  );
  
  // Send email with download links
  await sendDownloadEmail(customerId, downloadLinks);
}
```

---

## E. API Request/Response Examples

### Request:
```http
POST /api/downloads/photo/clx456def/signed-url HTTP/1.1
Host: api.example.com
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Response (Success):
```json
{
  "success": true,
  "data": {
    "downloadUrl": "https://d3rpiudmq0drd6.cloudfront.net/events/evt_123/originals/photo_456.jpg?Expires=1705318200&Signature=abc123...&Key-Pair-Id=K1234567890ABC",
    "expiresAt": "2024-01-15T11:30:00.000Z",
    "expiresIn": 3600
  }
}
```

### Response (No Access):
```json
{
  "success": false,
  "message": "You do not have access to this photo"
}
```

### Response (Photo Not Found):
```json
{
  "success": false,
  "message": "Photo not found"
}
```

### Response (Signing Not Configured):
```json
{
  "success": false,
  "message": "CloudFront signing not available. Check configuration."
}
```

---

## F. Security Architecture

### Separation of Concerns:

1. **Authorization Logic** (`downloadsService.canAccessPhoto`):
   - Checks if customer purchased photo
   - Verifies order status is PAID
   - Supports individual and gallery purchases
   - Database-driven access control

2. **Signing Logic** (`cloudFrontSigner`):
   - Generates time-limited signed URLs
   - Uses CloudFront private key
   - No knowledge of business logic
   - Pure cryptographic operation

### Security Features:

✅ **Private Originals**: Original S3 bucket requires signed URLs (configured in Terraform)

✅ **Time-Limited Access**: URLs expire after configured time (default 1 hour)

✅ **Purchase Verification**: Authorization checked before URL generation

✅ **No Raw S3 URLs**: Service never exposes direct S3 URLs

✅ **Private Key Security**: 
- Loaded once at startup
- Never logged or exposed
- File permissions: 600 (owner read/write only)
- Not committed to git

✅ **Signature Verification**: CloudFront verifies signature before serving file

---

## G. Error Handling

### Service Initialization:
```typescript
// If private key not found
console.warn('CloudFront signing not configured. Signed URLs will not be available.');
// Service continues but isAvailable() returns false

// If key file unreadable
console.error('Failed to load CloudFront private key:', error.message);
// Service continues but throws error on generateSignedUrl()
```

### Runtime Errors:
```typescript
// No access to photo
throw new Error('You do not have access to this photo');

// Photo not found
throw new Error('Photo not found');

// Original not available
throw new Error('Photo original not available');

// Signing not configured
throw new Error('CloudFront signing not available. Check configuration.');
```

---

## H. Testing Checklist

### Configuration Testing:
- [ ] Private key generated and secured
- [ ] Public key added to Terraform
- [ ] Terraform applied successfully
- [ ] Key pair ID obtained from Terraform output
- [ ] Private key uploaded to EC2
- [ ] Private key permissions set to 600
- [ ] Environment variables configured
- [ ] Backend restarted

### Functional Testing:
- [ ] Service initializes successfully
- [ ] `cloudFrontSigner.isAvailable()` returns true
- [ ] Signed URL generated for valid photo
- [ ] URL contains Expires, Signature, Key-Pair-Id parameters
- [ ] URL works in browser (downloads file)
- [ ] URL expires after configured time
- [ ] Expired URL returns 403 Forbidden
- [ ] Unsigned URL returns 403 Forbidden

### Authorization Testing:
- [ ] Customer with paid order can generate URL
- [ ] Customer without purchase gets 403 error
- [ ] Customer with unpaid order gets 403 error
- [ ] Full gallery purchase grants access to all event photos
- [ ] Individual purchase grants access only to purchased photo

### Error Testing:
- [ ] Invalid photo ID returns error
- [ ] Photo without originalS3Key returns error
- [ ] Missing private key handled gracefully
- [ ] Invalid private key handled gracefully

---

## I. Performance Considerations

✅ **Private Key Caching**: Loaded once at startup, not on every request

✅ **No Database Queries for Signing**: Signing is pure cryptographic operation

✅ **Batch Generation**: `generateSignedUrls()` for multiple photos

✅ **Async Operations**: All I/O operations are async

✅ **Minimal Memory**: Private key stored as string, not buffer

---

## J. Production Deployment Steps

### 1. Local Setup:
```bash
# Generate key pair
openssl genrsa -out cloudfront-private-key.pem 2048
openssl rsa -pubout -in cloudfront-private-key.pem -out cloudfront-public-key.pem

# Add public key to terraform.tfvars
# NEVER commit private key to git
```

### 2. Infrastructure Deployment:
```bash
cd infrastructure/terraform
terraform apply
# Note the cloudfront_key_pair_id output
```

### 3. Backend Deployment:
```bash
# Upload private key to EC2
scp -i ~/.ssh/key.pem cloudfront-private-key.pem ubuntu@EC2_IP:/home/ubuntu/app/

# SSH to EC2
ssh -i ~/.ssh/key.pem ubuntu@EC2_IP

# Set permissions
chmod 600 /home/ubuntu/app/cloudfront-private-key.pem

# Update .env
nano /home/ubuntu/app/.env
# Add:
# CLOUDFRONT_KEY_PAIR_ID=K1234567890ABC
# CLOUDFRONT_PRIVATE_KEY_PATH=/home/ubuntu/app/cloudfront-private-key.pem
# SIGNED_URL_EXPIRATION=3600

# Restart backend
pm2 restart graduation-photos-backend
```

### 4. Verification:
```bash
# Check logs
pm2 logs graduation-photos-backend

# Should see:
# "CloudFront signer initialized successfully"

# Test API
curl -X POST http://localhost:5000/api/downloads/photo/PHOTO_ID/signed-url \
  -H "Authorization: Bearer TOKEN"
```

---

## K. Key Benefits

✅ **Secure**: Originals remain private, only accessible via signed URLs

✅ **Time-Limited**: URLs expire automatically (default 1 hour)

✅ **Scalable**: CloudFront handles download traffic, not backend

✅ **Separation of Concerns**: Authorization logic separate from signing logic

✅ **Production-Ready**: Error handling, logging, graceful degradation

✅ **Type-Safe**: Full TypeScript support

✅ **Flexible**: Configurable expiration time

✅ **Efficient**: Private key loaded once, cached in memory

---

## L. Future Enhancements

### Potential Improvements:
1. **AWS Secrets Manager**: Store private key in Secrets Manager instead of file
2. **Key Rotation**: Automated key rotation with zero downtime
3. **Download Tracking**: Log all signed URL generations for analytics
4. **Rate Limiting**: Limit signed URL generation per customer
5. **Custom Expiration**: Allow customers to choose expiration time
6. **Batch Downloads**: Generate ZIP file with multiple photos
7. **Download Notifications**: Email customers when URLs are generated

---

**Status**: ✅ Stage 2 Signed Download Service Complete

**Ready for**: Production deployment with CloudFront private key setup
