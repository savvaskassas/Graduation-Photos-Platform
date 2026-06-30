import { z } from 'zod';

const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || '10485760'); // 10MB default

export const uploadPhotosSchema = z.object({
  eventId: z.string().cuid('Invalid event ID'),
});

export const photoIdSchema = z.object({
  photoId: z.string().cuid('Invalid photo ID'),
});

export const eventIdSchema = z.object({
  eventId: z.string().cuid('Invalid event ID'),
});

// File validation happens in multer middleware
export const validateImageFile = (mimetype: string, size: number): void => {
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  
  if (!allowedMimeTypes.includes(mimetype)) {
    throw new Error('Invalid file type. Only JPEG, PNG, and WebP are allowed.');
  }

  if (size > MAX_FILE_SIZE) {
    throw new Error(`File size exceeds maximum allowed size of ${MAX_FILE_SIZE / 1024 / 1024}MB`);
  }
};

export type UploadPhotosInput = z.infer<typeof uploadPhotosSchema>;
export type PhotoIdInput = z.infer<typeof photoIdSchema>;
export type EventIdInput = z.infer<typeof eventIdSchema>;
