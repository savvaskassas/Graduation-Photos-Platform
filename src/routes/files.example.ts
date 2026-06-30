/**
 * Example file upload routes
 * Shows how to integrate AWS S3 file uploads into Express routes
 *
 * This is a reference implementation - use as a template for your routes
 */

import express, { Request, Response, Router } from 'express';
import { fileUploadService } from '../services/FileUploadService.example';
import {
  generateS3Key,
  buildCloudFrontUrl,
  buildCloudFrontUrlWithOptions,
} from '../lib/aws';
import type { S3BucketType } from '../lib/aws';

const router: Router = express.Router();

/**
 * POST /api/files/upload
 * Uploads a file to S3
 *
 * Request body (form-data):
 * - file: File object
 * - userId: User ID
 * - bucketType: 'originals' | 'previews' | 'watermarks' | 'selfies'
 *
 * Response:
 * {
 *   "success": true,
 *   "upload": {
 *     "bucket": "my-bucket",
 *     "key": "2024-03/originals/user123/uuid.jpg",
 *     "size": 1024000,
 *     "mimeType": "image/jpeg",
 *     "url": "https://d123abc.cloudfront.net/2024-03/originals/user123/uuid.jpg"
 *   }
 * }
 */
router.post('/upload', async (req: Request, res: Response) => {
  try {
    const { userId, bucketType, file } = req.body as {
      userId: string;
      bucketType: S3BucketType;
      file: {
        data: Buffer;
        name: string;
        mimetype: string;
      };
    };

    // Validation
    if (!userId || !bucketType || !file) {
      return res.status(400).json({
        error: 'Missing required fields: userId, bucketType, file',
      });
    }

    // Upload file
    const uploadResult = await fileUploadService.uploadFile(file.data, {
      userId,
      bucketType,
      filename: file.name,
      mimeType: file.mimetype,
      size: file.data.length,
    });

    res.status(201).json({
      success: true,
      upload: uploadResult.upload,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Upload failed';
    console.error('Upload error:', message);

    res.status(400).json({
      success: false,
      error: message,
    });
  }
});

/**
 * POST /api/files/generate-key
 * Generates an S3 key without uploading
 * Useful for multi-step uploads or validation
 *
 * Request body:
 * {
 *   "userId": "user123",
 *   "bucketType": "originals",
 *   "filename": "photo.jpg"
 * }
 *
 * Response:
 * {
 *   "s3Key": "2024-03/originals/user123/uuid.jpg",
 *   "url": "https://d123abc.cloudfront.net/2024-03/originals/user123/uuid.jpg"
 * }
 */
router.post('/generate-key', (req: Request, res: Response) => {
  try {
    const { userId, bucketType, filename } = req.body as {
      userId: string;
      bucketType: S3BucketType;
      filename: string;
    };

    if (!userId || !bucketType || !filename) {
      return res.status(400).json({
        error: 'Missing required fields: userId, bucketType, filename',
      });
    }

    const s3Key = generateS3Key(bucketType, userId, filename);
    const url = buildCloudFrontUrl(s3Key);

    res.json({
      s3Key,
      url,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Key generation failed';

    res.status(400).json({
      error: message,
    });
  }
});

/**
 * GET /api/files/:s3Key/url
 * Gets a CloudFront URL for an S3 object
 * The S3 key should be URL-encoded in the path
 *
 * Example: GET /api/files/2024-03%2Foriginals%2Fuser123%2Fuuid.jpg/url
 *
 * Response:
 * {
 *   "s3Key": "2024-03/originals/user123/uuid.jpg",
 *   "url": "https://d123abc.cloudfront.net/2024-03/originals/user123/uuid.jpg"
 * }
 */
router.get('/:s3Key/url', (req: Request, res: Response) => {
  try {
    const { s3Key: encodedKey } = req.params;
    const s3Key = decodeURIComponent(encodedKey);

    const url = buildCloudFrontUrl(s3Key);

    res.json({
      s3Key,
      url,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'URL generation failed';

    res.status(400).json({
      error: message,
    });
  }
});

/**
 * GET /api/files/:s3Key/url/with-params
 * Gets a CloudFront URL with parameters (e.g., for image resizing)
 *
 * Query parameters:
 * - w: width
 * - h: height
 * - fit: crop, cover, fill, inside, outside
 * - quality: 1-100
 * - cacheBust: cache busting parameter
 *
 * Example: GET /api/files/2024-03%2Foriginals%2Fuser123%2Fuuid.jpg/url/with-params?w=300&h=300&fit=cover
 *
 * Response:
 * {
 *   "s3Key": "2024-03/originals/user123/uuid.jpg",
 *   "url": "https://d123abc.cloudfront.net/2024-03/originals/user123/uuid.jpg?w=300&h=300&fit=cover"
 * }
 */
router.get('/:s3Key/url/with-params', (req: Request, res: Response) => {
  try {
    const { s3Key: encodedKey } = req.params;
    const s3Key = decodeURIComponent(encodedKey);

    // Build query parameters from request
    const params: Record<string, string> = {};
    if (req.query.w) params.w = String(req.query.w);
    if (req.query.h) params.h = String(req.query.h);
    if (req.query.fit) params.fit = String(req.query.fit);
    if (req.query.quality) params.quality = String(req.query.quality);

    const url = buildCloudFrontUrlWithOptions(s3Key, {
      params: Object.keys(params).length > 0 ? params : undefined,
      cacheBust: req.query.cacheBust ? String(req.query.cacheBust) : undefined,
    });

    res.json({
      s3Key,
      url,
      params: Object.keys(params).length > 0 ? params : undefined,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'URL generation failed';

    res.status(400).json({
      error: message,
    });
  }
});

/**
 * GET /api/files/:s3Key/metadata
 * Gets metadata about an S3 object
 *
 * Response:
 * {
 *   "key": "2024-03/originals/user123/uuid.jpg",
 *   "size": 1024000,
 *   "lastModified": "2024-03-21T10:30:45.000Z",
 *   "contentType": "image/jpeg",
 *   "etag": "\"abc123def456\"",
 *   "url": "https://d123abc.cloudfront.net/2024-03/originals/user123/uuid.jpg"
 * }
 */
router.get('/:s3Key/metadata', async (req: Request, res: Response) => {
  try {
    const { s3Key: encodedKey } = req.params;
    const s3Key = decodeURIComponent(encodedKey);

    const metadata = await fileUploadService.getObjectMetadata(s3Key);

    res.json(metadata);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Metadata fetch failed';

    res.status(400).json({
      error: message,
    });
  }
});

/**
 * Example: Batch upload route
 * POST /api/files/upload-batch
 *
 * Request body:
 * {
 *   "userId": "user123",
 *   "files": [
 *     {
 *       "data": <Buffer>,
 *       "name": "photo1.jpg",
 *       "mimetype": "image/jpeg"
 *     },
 *     ...
 *   ]
 * }
 */
router.post('/upload-batch', async (req: Request, res: Response) => {
  try {
    const { userId, files } = req.body as {
      userId: string;
      files: Array<{
        data: Buffer;
        name: string;
        mimetype: string;
      }>;
    };

    if (!userId || !files || files.length === 0) {
      return res.status(400).json({
        error: 'Missing required fields: userId, files',
      });
    }

    // Upload all files in parallel
    const results = await Promise.all(
      files.map((file) =>
        fileUploadService.uploadFile(file.data, {
          userId,
          bucketType: 'originals',
          filename: file.name,
          mimeType: file.mimetype,
          size: file.data.length,
        })
      )
    );

    res.status(201).json({
      success: true,
      count: results.length,
      uploads: results.map((r) => r.upload),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Batch upload failed';

    res.status(400).json({
      success: false,
      error: message,
    });
  }
});

export default router;
