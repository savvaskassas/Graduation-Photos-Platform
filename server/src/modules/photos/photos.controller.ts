import { Response } from 'express';
import { AuthRequest } from '../../types';
import { photosService } from './photos.service';
import { asyncHandler } from '../../utils/errors';
import { sendSuccess, sendError } from '../../utils/response';
import { uploadPhotosSchema, photoIdSchema, eventIdSchema } from './photos.validation';
import { transformPhotosUrls, transformPhotoUrls } from '../../utils/photo-urls';
import { z } from 'zod';
import type { PhotoProcessingStatusDTO, EventProcessingSummaryDTO } from './photos.dto';

export class PhotosController {
  uploadPhotos = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    console.log('[UPLOAD] Request received for eventId:', req.params.eventId);
    console.log('[UPLOAD] User ID:', req.user.userId);
    console.log('[UPLOAD] Files count:', req.files?.length || 0);
    console.log('[UPLOAD] File names:', ((req.files as any[]) || []).map(f => f.originalname));

    try {
      const { eventId } = uploadPhotosSchema.parse(req.params);
      const files = req.files as Express.Multer.File[];

      if (!files || files.length === 0) {
        console.log('[UPLOAD] ERROR: No files in request');
        return sendError(res, 'No files uploaded', 400);
      }

      console.log('[UPLOAD] Starting upload service for', files.length, 'files');
      const photos = await photosService.uploadPhotos(
        eventId,
        req.user.userId,
        files
      );
      console.log('[UPLOAD] SUCCESS: Uploaded', photos.length, 'photos');

      // Transform S3 keys to CloudFront URLs
      const photosWithUrls = transformPhotosUrls(photos);

      sendSuccess(
        res,
        `Successfully uploaded ${photos.length} photo(s)`,
        { photos: photosWithUrls },
        201
      );
    } catch (error: any) {
      console.error('[UPLOAD] CONTROLLER ERROR:', error?.message);
      console.error('[UPLOAD] CONTROLLER STACK:', error?.stack);
      console.error('[UPLOAD] FULL ERROR:', error);
      if (error instanceof z.ZodError) {
        return sendError(res, error.errors[0].message, 400);
      }
      throw error;
    }
  });

  getEventPhotos = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    try {
      const { eventId } = eventIdSchema.parse(req.params);
      const photos = await photosService.getEventPhotos(eventId, req.user.userId);

      // Transform S3 keys to CloudFront URLs
      const photosWithUrls = transformPhotosUrls(photos);

      sendSuccess(res, 'Photos retrieved successfully', { photos: photosWithUrls });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return sendError(res, error.errors[0].message, 400);
      }
      throw error;
    }
  });

  getPhotoById = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    try {
      const { photoId } = photoIdSchema.parse(req.params);
      const photo = await photosService.getPhotoById(photoId, req.user.userId);

      // Transform S3 keys to CloudFront URLs
      const photoWithUrls = transformPhotoUrls(photo);

      sendSuccess(res, 'Photo retrieved successfully', { photo: photoWithUrls });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return sendError(res, error.errors[0].message, 400);
      }
      throw error;
    }
  });

  deletePhoto = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    try {
      const { photoId } = photoIdSchema.parse(req.params);
      await photosService.deletePhoto(photoId, req.user.userId);

      sendSuccess(res, 'Photo deleted successfully');
    } catch (error) {
      if (error instanceof z.ZodError) {
        return sendError(res, error.errors[0].message, 400);
      }
      throw error;
    }
  });

  /**
   * POST /photos/processing-status
   * Body: { photoIds: string[] }
   *
   * Batch poll endpoint so the frontend can track background processing
   * progress after an upload.
   */
  getProcessingStatus = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    const { photoIds } = req.body;

    if (!Array.isArray(photoIds) || photoIds.length === 0) {
      return sendError(res, 'photoIds must be a non-empty array', 400);
    }

    // Cap at 100 to prevent abuse
    if (photoIds.length > 100) {
      return sendError(res, 'Maximum 100 photo IDs per request', 400);
    }

    const statuses: PhotoProcessingStatusDTO[] = await photosService.getProcessingStatus(
      photoIds,
      req.user.userId,
    );

    sendSuccess(res, 'Processing status retrieved', { statuses });
  });

  /**
   * GET /photos/event/:eventId/processing-summary
   *
   * Aggregate counts by status for all photos in an event.
   * Lets the frontend show an overall progress bar.
   */
  getEventProcessingSummary = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    try {
      const { eventId } = eventIdSchema.parse(req.params);
      const summary: EventProcessingSummaryDTO = await photosService.getEventProcessingSummary(
        eventId,
        req.user.userId,
      );

      sendSuccess(res, 'Event processing summary retrieved', { summary });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return sendError(res, error.errors[0].message, 400);
      }
      throw error;
    }
  });
}

export const photosController = new PhotosController();
