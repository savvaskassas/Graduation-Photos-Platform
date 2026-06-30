# Backend Code Examples for AWS S3 Operations

## Setup AWS SDK v3

```bash
cd server
npm install @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
```

## S3 Client Configuration

Create `server/src/config/s3.ts`:

```typescript
import { S3Client } from '@aws-sdk/client-s3';

// No credentials needed - EC2 uses IAM role
export const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'eu-central-1',
});

export const S3_BUCKETS = {
  ORIGINALS: process.env.S3_BUCKET_ORIGINALS!,
  PREVIEWS: process.env.S3_BUCKET_PREVIEWS!,
  WATERMARKS: process.env.S3_BUCKET_WATERMARKS!,
  SELFIES: process.env.S3_BUCKET_SELFIES!,
};
```

## 1. Upload Original Photo (Photographer)

```typescript
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { s3Client, S3_BUCKETS } from '../config/s3';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';

export async function uploadOriginalPhoto(
  file: Express.Multer.File,
  eventId: string
): Promise<{ key: string; url: string }> {
  const fileExtension = path.extname(file.originalname);
  const key = `events/${eventId}/originals/${uuidv4()}${fileExtension}`;

  const command = new PutObjectCommand({
    Bucket: S3_BUCKETS.ORIGINALS,
    Key: key,
    Body: file.buffer,
    ContentType: file.mimetype,
    Metadata: {
      originalName: file.originalname,
      eventId: eventId,
      uploadedAt: new Date().toISOString(),
    },
  });

  await s3Client.send(command);

  return {
    key,
    url: `s3://${S3_BUCKETS.ORIGINALS}/${key}`,
  };
}
```

## 2. Upload Preview Image

```typescript
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { s3Client, S3_BUCKETS } from '../config/s3';
import sharp from 'sharp';

export async function uploadPreviewImage(
  originalKey: string,
  originalBuffer: Buffer
): Promise<{ key: string; url: string }> {
  // Generate preview (max 1200px width, 80% quality)
  const previewBuffer = await sharp(originalBuffer)
    .resize(1200, null, {
      withoutEnlargement: true,
      fit: 'inside',
    })
    .jpeg({ quality: 80 })
    .toBuffer();

  const key = originalKey.replace('/originals/', '/previews/');

  const command = new PutObjectCommand({
    Bucket: S3_BUCKETS.PREVIEWS,
    Key: key,
    Body: previewBuffer,
    ContentType: 'image/jpeg',
    CacheControl: 'public, max-age=31536000',
  });

  await s3Client.send(command);

  const cloudfrontDomain = process.env.CLOUDFRONT_DOMAIN;
  return {
    key,
    url: `https://${cloudfrontDomain}/previews/${key}`,
  };
}
```

## 3. Upload Watermarked Image

```typescript
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { s3Client, S3_BUCKETS } from '../config/s3';
import sharp from 'sharp';

export async function uploadWatermarkedImage(
  originalKey: string,
  originalBuffer: Buffer,
  watermarkText: string
): Promise<{ key: string; url: string }> {
  // Generate watermarked image
  const watermarkedBuffer = await sharp(originalBuffer)
    .resize(1200, null, {
      withoutEnlargement: true,
      fit: 'inside',
    })
    .composite([
      {
        input: Buffer.from(
          `<svg width="1200" height="100">
            <text x="50%" y="50" font-size="24" fill="rgba(255,255,255,0.5)" 
                  text-anchor="middle" font-family="Arial">
              ${watermarkText}
            </text>
          </svg>`
        ),
        gravity: 'southeast',
      },
    ])
    .jpeg({ quality: 80 })
    .toBuffer();

  const key = originalKey.replace('/originals/', '/watermarks/');

  const command = new PutObjectCommand({
    Bucket: S3_BUCKETS.WATERMARKS,
    Key: key,
    Body: watermarkedBuffer,
    ContentType: 'image/jpeg',
    CacheControl: 'public, max-age=31536000',
  });

  await s3Client.send(command);

  const cloudfrontDomain = process.env.CLOUDFRONT_DOMAIN;
  return {
    key,
    url: `https://${cloudfrontDomain}/watermarks/${key}`,
  };
}
```

## 4. Upload Customer Selfie

```typescript
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { s3Client, S3_BUCKETS } from '../config/s3';
import { v4 as uuidv4 } from 'uuid';

export async function uploadCustomerSelfie(
  file: Express.Multer.File,
  customerId: string
): Promise<{ key: string; url: string }> {
  const key = `customers/${customerId}/selfies/${uuidv4()}.jpg`;

  const command = new PutObjectCommand({
    Bucket: S3_BUCKETS.SELFIES,
    Key: key,
    Body: file.buffer,
    ContentType: 'image/jpeg',
    Metadata: {
      customerId: customerId,
      uploadedAt: new Date().toISOString(),
    },
  });

  await s3Client.send(command);

  return {
    key,
    url: `s3://${S3_BUCKETS.SELFIES}/${key}`,
  };
}
```

## 5. Generate Pre-Signed Upload URL (Direct Upload)

```typescript
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { s3Client, S3_BUCKETS } from '../config/s3';
import { v4 as uuidv4 } from 'uuid';

export async function generateSelfieUploadUrl(
  customerId: string,
  contentType: string
): Promise<{ uploadUrl: string; key: string }> {
  const key = `customers/${customerId}/selfies/${uuidv4()}.jpg`;

  const command = new PutObjectCommand({
    Bucket: S3_BUCKETS.SELFIES,
    Key: key,
    ContentType: contentType,
    Metadata: {
      customerId: customerId,
    },
  });

  // URL valid for 5 minutes
  const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });

  return {
    uploadUrl,
    key,
  };
}
```

## 6. Get Object from S3

```typescript
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { s3Client, S3_BUCKETS } from '../config/s3';

export async function getOriginalPhoto(key: string): Promise<Buffer> {
  const command = new GetObjectCommand({
    Bucket: S3_BUCKETS.ORIGINALS,
    Key: key,
  });

  const response = await s3Client.send(command);
  const stream = response.Body as ReadableStream;
  
  // Convert stream to buffer
  const chunks: Uint8Array[] = [];
  const reader = stream.getReader();
  
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  
  return Buffer.concat(chunks);
}
```

## 7. Delete Preview/Watermark (Cleanup)

```typescript
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { s3Client, S3_BUCKETS } from '../config/s3';

export async function deletePreviewImage(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: S3_BUCKETS.PREVIEWS,
    Key: key,
  });

  await s3Client.send(command);
}

export async function deleteWatermarkImage(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: S3_BUCKETS.WATERMARKS,
    Key: key,
  });

  await s3Client.send(command);
}
```

## 8. Complete Photo Upload Workflow

```typescript
import multer from 'express';
import { Router } from 'express';
import {
  uploadOriginalPhoto,
  uploadPreviewImage,
  uploadWatermarkedImage,
} from '../services/s3';
import { getOriginalPhoto } from '../services/s3';
import { authenticatePhotographer } from '../middlewares/auth';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: parseInt(process.env.UPLOAD_MAX_SIZE || '52428800'), // 50MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  },
});

router.post(
  '/events/:eventId/photos',
  authenticatePhotographer,
  upload.single('photo'),
  async (req, res) => {
    try {
      const { eventId } = req.params;
      const file = req.file;

      if (!file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      // 1. Upload original to S3
      const original = await uploadOriginalPhoto(file, eventId);

      // 2. Generate and upload preview
      const preview = await uploadPreviewImage(original.key, file.buffer);

      // 3. Generate and upload watermarked version
      const watermark = await uploadWatermarkedImage(
        original.key,
        file.buffer,
        'Graduation Photos © 2024'
      );

      // 4. Save to database
      const photo = await prisma.photo.create({
        data: {
          eventId,
          originalKey: original.key,
          previewKey: preview.key,
          watermarkKey: watermark.key,
          previewUrl: preview.url,
          watermarkUrl: watermark.url,
          fileName: file.originalname,
          fileSize: file.size,
          mimeType: file.mimetype,
        },
      });

      res.json({
        success: true,
        photo: {
          id: photo.id,
          previewUrl: preview.url,
          watermarkUrl: watermark.url,
        },
      });
    } catch (error) {
      console.error('Photo upload error:', error);
      res.status(500).json({ error: 'Failed to upload photo' });
    }
  }
);

export default router;
```

## 9. Customer Selfie Upload Endpoint

```typescript
router.post(
  '/customers/selfie',
  authenticateCustomer,
  upload.single('selfie'),
  async (req, res) => {
    try {
      const customerId = req.user.id;
      const file = req.file;

      if (!file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      // Upload selfie
      const selfie = await uploadCustomerSelfie(file, customerId);

      // Save to database
      await prisma.customer.update({
        where: { id: customerId },
        data: {
          selfieKey: selfie.key,
          selfieUploadedAt: new Date(),
        },
      });

      // TODO: Trigger face recognition job
      // await queueFaceRecognitionJob(customerId, selfie.key);

      res.json({
        success: true,
        message: 'Selfie uploaded successfully',
      });
    } catch (error) {
      console.error('Selfie upload error:', error);
      res.status(500).json({ error: 'Failed to upload selfie' });
    }
  }
);
```

## 10. Error Handling

```typescript
import { S3ServiceException } from '@aws-sdk/client-s3';

export async function safeS3Upload(
  uploadFn: () => Promise<any>
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const data = await uploadFn();
    return { success: true, data };
  } catch (error) {
    if (error instanceof S3ServiceException) {
      console.error('S3 Error:', {
        name: error.name,
        message: error.message,
        statusCode: error.$metadata.httpStatusCode,
      });
      return {
        success: false,
        error: `S3 upload failed: ${error.message}`,
      };
    }
    throw error;
  }
}
```

## Environment Variables Required

```env
AWS_REGION=eu-central-1
S3_BUCKET_ORIGINALS=graduation-photos-originals-production
S3_BUCKET_PREVIEWS=graduation-photos-previews-production
S3_BUCKET_WATERMARKS=graduation-photos-watermarks-production
S3_BUCKET_SELFIES=graduation-photos-selfies-production
CLOUDFRONT_DOMAIN=d1234567890abc.cloudfront.net
UPLOAD_MAX_SIZE=52428800
```

## Testing

```typescript
// Test S3 connection
import { ListBucketsCommand } from '@aws-sdk/client-s3';
import { s3Client } from './config/s3';

async function testS3Connection() {
  try {
    const command = new ListBucketsCommand({});
    const response = await s3Client.send(command);
    console.log('✅ S3 connection successful');
    console.log('Buckets:', response.Buckets?.map(b => b.Name));
  } catch (error) {
    console.error('❌ S3 connection failed:', error);
  }
}
```

---

**Note:** All these examples assume the EC2 instance has the IAM role attached with proper S3 permissions. No AWS credentials are needed in the code.
