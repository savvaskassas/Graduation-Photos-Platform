import { Router } from 'express';
import multer from 'multer';
import { customerFaceProfileController } from './customer-face-profile.controller';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { UserRole } from '@prisma/client';

const router = Router();

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'), // 10MB default
    files: 1,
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

// All routes require authentication and customer role
router.use(authenticate);
router.use(authorize(UserRole.customer));

// Upload selfie
router.post('/upload', upload.single('selfie'), customerFaceProfileController.uploadSelfie);

// Get selfie processing status
router.get('/status', customerFaceProfileController.getProcessingStatus);

// Get my profile
router.get('/me', customerFaceProfileController.getMyProfile);

// Stream my selfie image bytes (private bucket proxy)
router.get('/me/selfie', customerFaceProfileController.streamMySelfie);

// Delete my profile
router.delete('/me', customerFaceProfileController.deleteMyProfile);

export default router;
