# Stage 2 Customer Selfie Upload Flow - Implementation Summary

## Overview
Complete customer selfie upload flow for authenticated customers with S3 storage, face detection validation, and face profile management.

---

## A. Files Updated

### 1. `src/modules/customer-face-profile/customer-face-profile.service.ts`
**Changes**:
- ✅ Updated imports to use S3 key builders (`buildSelfieS3Key`, `getFileExtension`)
- ✅ Rewrote `uploadSelfie` method with proper S3 integration
- ✅ Build deterministic S3 key: `customers/{customerId}/selfie.{ext}`
- ✅ Upload selfie to S3 selfies bucket
- ✅ Write buffer to temp file for face detection processing
- ✅ Validate exactly one face detected (reject if 0 or multiple faces)
- ✅ Store face embedding vector in database
- ✅ Replace existing profile if customer already has one
- ✅ Delete old selfie from S3 when replacing
- ✅ Return CloudFront URL in response
- ✅ Proper cleanup of temp files
- ✅ Removed unused `getLocalFilePath` method

---

## B. Existing Files (No Changes Needed)

### 1. `src/modules/customer-face-profile/customer-face-profile.routes.ts`
**Already Configured**:
- ✅ Multer configured for memory storage
- ✅ File size limit: 10MB (configurable via `MAX_FILE_SIZE`)
- ✅ Single file upload: `upload.single('selfie')`
- ✅ File type validation: JPEG, PNG, WebP only
- ✅ Authentication required (`authenticate` middleware)
- ✅ Customer-only access (`authorize(UserRole.customer)`)
- ✅ Routes:
  - `POST /api/customer-face-profile/upload` - Upload selfie
  - `GET /api/customer-face-profile/me` - Get my profile
  - `DELETE /api/customer-face-profile/me` - Delete my profile

### 2. `src/modules/customer-face-profile/customer-face-profile.controller.ts`
**Already Configured**:
- ✅ Validates uploaded file exists
- ✅ Calls `customerFaceProfileService.uploadSelfie()`
- ✅ Returns 201 status on success
- ✅ Handles 404 gracefully for getMyProfile (returns null)
- ✅ Proper error handling

### 3. `src/modules/customer-face-profile/customer-face-profile.validation.ts`
**Already Configured**:
- ✅ File validation function
- ✅ MIME type validation
- ✅ File size validation

### 4. `src/app.ts`
**Already Configured**:
- ✅ Routes registered at `/api/customer-face-profile`

---

## C. Route Registration

✅ **No changes needed** - Route already registered in `app.ts`:
```typescript
app.use('/api/customer-face-profile', customerFaceProfileRoutes);
```

---

## D. Schema Assumptions (Already Exist)

### CustomerFaceProfile Model:
```prisma
model CustomerFaceProfile {
  id              String   @id @default(cuid())
  customerId      String   @unique
  selfieS3Key     String                        // ✅ S3 key field exists
  selfiePreviewUrl String?                      // Legacy field (not used)
  embeddingRef    String                        // Reference ID for embedding
  embeddingStorageType EmbeddingStorageType @default(INLINE_TEXT)
  embeddingVector String?  @db.Text            // JSON array of floats
  confidence      Float                         // Face detection confidence
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  customer User    @relation(fields: [customerId], references: [id], onDelete: Cascade)
  matches  Match[]
}
```

**Schema Status**: ✅ All required fields exist, no migration needed

---

## E. Upload Flow Architecture

### Request Flow:
```
1. Client → POST /api/customer-face-profile/upload
   Headers: Authorization: Bearer <token>
   Body: multipart/form-data with 'selfie' field

2. Multer Middleware
   - Validates file type (JPEG, PNG, WebP)
   - Validates file size (max 10MB)
   - Stores file in memory as buffer

3. Authenticate Middleware
   - Verifies JWT token
   - Extracts user info (userId, email, role)

4. Authorize Middleware
   - Checks user role = customer

5. Customer Face Profile Controller
   - Validates file exists
   - Calls customerFaceProfileService.uploadSelfie()

6. Customer Face Profile Service
   - Validate file type and size
   - Generate S3 key: customers/{customerId}/selfie.{ext}
   - Upload selfie to S3 selfies bucket
   - Write buffer to temp file
   - Send temp file to face detection API
   - Validate exactly 1 face detected
   - Extract face embedding vector
   - Check if profile exists:
     a. If exists: Delete old selfie from S3, update profile
     b. If new: Create new profile
   - Store S3 key and embedding in database
   - Clean up temp file
   - Return profile with CloudFront URL

7. Controller Response
   - Return profile with selfieUrl (CloudFront URL)
```

---

## F. S3 Key Structure

### Customer Selfie:
```
customers/{customerId}/selfie.{ext}
Example: customers/clx789ghi/selfie.jpg
```

---

## G. Database Record

### CustomerFaceProfile:
```typescript
{
  id: string (CUID)
  customerId: string (unique)
  selfieS3Key: string
  embeddingRef: string (e.g., "customer-clx789ghi")
  embeddingStorageType: 'INLINE_TEXT'
  embeddingVector: string (JSON array of floats)
  confidence: number (0-1)
  createdAt: DateTime
  updatedAt: DateTime
}
```

---

## H. API Request/Response Examples

### Request:
```http
POST /api/customer-face-profile/upload HTTP/1.1
Host: api.example.com
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: multipart/form-data; boundary=----WebKitFormBoundary

------WebKitFormBoundary
Content-Disposition: form-data; name="selfie"; filename="my-selfie.jpg"
Content-Type: image/jpeg

<binary data>
------WebKitFormBoundary--
```

### Response (Success - New Profile):
```json
{
  "success": true,
  "message": "Selfie uploaded and processed successfully",
  "data": {
    "profile": {
      "id": "clx456def",
      "customerId": "clx789ghi",
      "selfieS3Key": "customers/clx789ghi/selfie.jpg",
      "embeddingRef": "customer-clx789ghi",
      "embeddingStorageType": "INLINE_TEXT",
      "confidence": 0.98,
      "selfieUrl": "https://d3rpiudmq0drd6.cloudfront.net/customers/clx789ghi/selfie.jpg",
      "createdAt": "2024-01-15T10:30:00.000Z",
      "updatedAt": "2024-01-15T10:30:00.000Z"
    }
  }
}
```

### Response (Success - Updated Profile):
```json
{
  "success": true,
  "message": "Selfie uploaded and processed successfully",
  "data": {
    "profile": {
      "id": "clx456def",
      "customerId": "clx789ghi",
      "selfieS3Key": "customers/clx789ghi/selfie.jpg",
      "embeddingRef": "customer-clx789ghi",
      "embeddingStorageType": "INLINE_TEXT",
      "confidence": 0.99,
      "selfieUrl": "https://d3rpiudmq0drd6.cloudfront.net/customers/clx789ghi/selfie.jpg",
      "createdAt": "2024-01-10T08:00:00.000Z",
      "updatedAt": "2024-01-15T10:30:00.000Z"
    }
  }
}
```

### Response (Error - No Face Detected):
```json
{
  "success": false,
  "message": "No face detected in the selfie. Please upload a clear photo of your face.",
  "statusCode": 400
}
```

### Response (Error - Multiple Faces):
```json
{
  "success": false,
  "message": "Multiple faces detected. Please upload a selfie with only your face.",
  "statusCode": 400
}
```

### Response (Error - Invalid File Type):
```json
{
  "success": false,
  "message": "Invalid file type. Only JPEG, PNG, and WebP are allowed.",
  "statusCode": 400
}
```

---

## I. Get Profile Request/Response

### Request:
```http
GET /api/customer-face-profile/me HTTP/1.1
Host: api.example.com
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Response (Profile Exists):
```json
{
  "success": true,
  "message": "Profile retrieved successfully",
  "data": {
    "profile": {
      "id": "clx456def",
      "customerId": "clx789ghi",
      "selfieS3Key": "customers/clx789ghi/selfie.jpg",
      "embeddingRef": "customer-clx789ghi",
      "embeddingStorageType": "INLINE_TEXT",
      "confidence": 0.98,
      "selfieUrl": "https://d3rpiudmq0drd6.cloudfront.net/customers/clx789ghi/selfie.jpg",
      "createdAt": "2024-01-15T10:30:00.000Z",
      "updatedAt": "2024-01-15T10:30:00.000Z"
    }
  }
}
```

### Response (No Profile):
```json
{
  "success": true,
  "message": "No profile found",
  "data": {
    "profile": null
  }
}
```

---

## J. Delete Profile Request/Response

### Request:
```http
DELETE /api/customer-face-profile/me HTTP/1.1
Host: api.example.com
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Response:
```json
{
  "success": true,
  "message": "Profile deleted successfully"
}
```

---

## K. Security Features

✅ **Authentication Required**: JWT token validation via `authenticate` middleware

✅ **Role-Based Authorization**: Only customers can upload selfies

✅ **Face Validation**: Exactly one face must be detected

✅ **File Type Validation**: Only JPEG, PNG, WebP allowed

✅ **File Size Limits**: 10MB max (configurable)

✅ **Profile Isolation**: Customers can only access their own profile

✅ **Automatic Cleanup**: Old selfies deleted when replaced

✅ **Temp File Cleanup**: Temporary files cleaned up after processing

✅ **Embedding Security**: Embedding vectors not exposed in API responses (except during upload)

---

## L. Face Detection Integration

### Face API Client:
- **Endpoint**: `POST {FACE_SERVICE_URL}/process-photo`
- **Input**: File path (temp file created from buffer)
- **Output**: Array of detected faces with embeddings
- **Timeout**: 30 seconds
- **Validation**: Exactly 1 face required

### Face Detection Response:
```typescript
{
  success: boolean;
  faces: [
    {
      faceIndex: 0;
      boundingBox: { x: 100, y: 150, width: 200, height: 250 };
      confidence: 0.98;
      embeddingVector: [0.123, -0.456, 0.789, ...]; // 128 or 512 dimensions
    }
  ];
}
```

---

## M. Error Handling

✅ **Face Processing Failure**: Uploaded file deleted, error returned to client

✅ **No Face Detected**: Uploaded file deleted, clear error message

✅ **Multiple Faces**: Uploaded file deleted, clear error message

✅ **Temp File Cleanup**: Always cleaned up in finally block

✅ **Old Selfie Deletion**: Errors logged but don't fail the upload

---

## N. Performance Optimizations

✅ **Memory Storage**: Files stored in memory (no disk I/O except temp file)

✅ **Temp File Usage**: Only for face detection API (cleaned up immediately)

✅ **Single File Upload**: Only one selfie at a time

✅ **Async Operations**: All I/O operations are async

✅ **CloudFront CDN**: Selfies served via CloudFront for fast access

---

## O. Testing Checklist

### Local Testing (STORAGE_TYPE=local):
- [ ] Upload selfie with 1 face (should succeed)
- [ ] Upload selfie with 0 faces (should fail)
- [ ] Upload selfie with 2+ faces (should fail)
- [ ] Upload JPEG file (should succeed)
- [ ] Upload PNG file (should succeed)
- [ ] Upload WebP file (should succeed)
- [ ] Upload PDF file (should fail)
- [ ] Upload file >10MB (should fail)
- [ ] Replace existing selfie (should delete old one)
- [ ] Get profile (should return profile)
- [ ] Delete profile (should delete selfie and profile)
- [ ] Test unauthorized user (photographer should fail)

### S3 Testing (STORAGE_TYPE=s3):
- [ ] Upload selfie to S3
- [ ] Verify file in S3 selfies bucket
- [ ] Verify S3 key in database
- [ ] Verify CloudFront URL in response
- [ ] Verify CloudFront URL is accessible
- [ ] Replace selfie (verify old one deleted from S3)
- [ ] Delete profile (verify selfie deleted from S3)
- [ ] Verify temp files cleaned up

### Face Detection Testing:
- [ ] Test with clear frontal face (should succeed)
- [ ] Test with side profile (may fail or low confidence)
- [ ] Test with sunglasses (may fail)
- [ ] Test with mask (should fail)
- [ ] Test with group photo (should fail - multiple faces)
- [ ] Test with no people (should fail - no faces)

---

## P. Environment Variables

```bash
# File Upload Limits
MAX_FILE_SIZE=10485760          # 10MB in bytes

# Storage Configuration
STORAGE_TYPE=s3                 # 'local' or 's3'

# AWS S3 Configuration
AWS_REGION=eu-central-1
AWS_S3_BUCKET_SELFIES=graduation-photos-selfies

# AWS CloudFront Configuration
AWS_CLOUDFRONT_DOMAIN=d3rpiudmq0drd6.cloudfront.net

# Face Detection Service
FACE_SERVICE_URL=http://localhost:8000
```

---

## Q. Next Steps

### Immediate:
1. **Deploy to EC2**: Push changes and restart backend
2. **Test Upload Flow**: Upload selfie via API
3. **Verify S3 Storage**: Check S3 selfies bucket
4. **Verify CloudFront URL**: Test selfie URL in browser
5. **Test Face Detection**: Verify face validation works

### Next Phase:
6. **Face Matching**: Match customer selfie with event photos
7. **Match Results**: Display matched photos to customers
8. **Match Filtering**: Allow customers to hide incorrect matches

---

## R. Key Benefits

✅ **S3 Storage**: Scalable storage for customer selfies

✅ **CDN Performance**: Selfies served via CloudFront

✅ **Face Validation**: Ensures quality selfies for matching

✅ **Profile Management**: Easy replace/delete functionality

✅ **Secure**: Customer-only access, profile isolation

✅ **Type Safe**: Full TypeScript support

✅ **Clean Architecture**: Modular design (route → controller → service)

✅ **Production Ready**: Error handling, validation, cleanup

---

**Status**: ✅ Stage 2 Customer Selfie Upload Flow Complete

**Ready for**: Deployment and testing with S3 storage and face detection service
