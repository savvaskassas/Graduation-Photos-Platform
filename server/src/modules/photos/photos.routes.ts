import { Router } from 'express';
import multer from 'multer';
import { photosController } from './photos.controller';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { UserRole } from '@prisma/client';

const router = Router();

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'), // 10MB default
    files: parseInt(process.env.MAX_FILES_PER_UPLOAD || '20'),
  },
  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, and WebP are allowed.'));
    }
  },
});

// All routes require authentication
router.use(authenticate);

// Upload photos - photographers only
router.post(
  '/upload/:eventId',
  (req, res, next) => {
    console.log('[MULTER-DEBUG] Upload request received');
    console.log('[MULTER-DEBUG] Content-Type:', req.headers['content-type']);
    next();
  },
  authorize(UserRole.photographer),
  upload.array('photos', 20),
  (req, res, next) => {
    console.log('[MULTER-DEBUG] After multer - files received:', req.files?.length || 0);
    if (req.files) {
      console.log('[MULTER-DEBUG] Files:', (req.files as any[]).map(f => ({ name: f.originalname, size: f.size })));
    }
    next();
  },
  photosController.uploadPhotos
);

// Get photos for an event - photographers only
router.get(
  '/event/:eventId',
  authorize(UserRole.photographer),
  photosController.getEventPhotos
);

// Event-level processing summary - photographers only
router.get(
  '/event/:eventId/processing-summary',
  authorize(UserRole.photographer),
  photosController.getEventProcessingSummary
);

// Get single photo - photographers only
router.get(
  '/:photoId',
  authorize(UserRole.photographer),
  photosController.getPhotoById
);

// Delete photo - photographers only
router.delete(
  '/:photoId',
  authorize(UserRole.photographer),
  photosController.deletePhoto
);

// Batch processing status - photographers only
router.post(
  '/processing-status',
  authorize(UserRole.photographer),
  photosController.getProcessingStatus
);

export default router;
