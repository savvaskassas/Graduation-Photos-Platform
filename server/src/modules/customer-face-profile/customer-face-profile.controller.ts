import { Response } from 'express';
import { AuthRequest } from '../../types';
import { customerFaceProfileService } from './customer-face-profile.service';
import { asyncHandler } from '../../utils/errors';
import { sendSuccess, sendError } from '../../utils/response';
import { toSelfieProcessingStatusDTO } from './customer-face-profile.dto';
import prisma from '../../lib/prisma';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { config } from '../../config';

const s3Client = new S3Client({ region: config.aws.region });

export class CustomerFaceProfileController {
  uploadSelfie = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    const file = req.file;

    if (!file) {
      return sendError(res, 'No file uploaded', 400);
    }

    const profile = await customerFaceProfileService.uploadSelfie(req.user.userId, file);

    sendSuccess(res, 'Selfie uploaded and queued for processing', { profile }, 201);
  });

  getProcessingStatus = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    const row = await customerFaceProfileService.getProcessingStatus(req.user.userId);
    const status = row ? toSelfieProcessingStatusDTO(row) : null;
    sendSuccess(res, 'Processing status retrieved', { status });
  });

  getMyProfile = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    try {
      const profile = await customerFaceProfileService.getMyProfile(req.user.userId);
      sendSuccess(res, 'Profile retrieved successfully', { profile });
    } catch (error: any) {
      if (error.statusCode === 404) {
        return sendSuccess(res, 'No profile found', { profile: null });
      }
      throw error;
    }
  });

  deleteMyProfile = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    await customerFaceProfileService.deleteMyProfile(req.user.userId);
    sendSuccess(res, 'Profile deleted successfully');
  });

  /**
   * Stream the customer's own selfie image through the backend.
   * The selfies bucket is private and not served via our CloudFront
   * distribution, so we proxy the bytes here (auth is enforced by the
   * route middleware).
   */
  streamMySelfie = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    const profile = await prisma.customerFaceProfile.findUnique({
      where: { customerId: req.user.userId },
      select: { selfieS3Key: true },
    });

    if (!profile || !profile.selfieS3Key) {
      return sendError(res, 'Selfie not found', 404);
    }

    const s3Response = await s3Client.send(
      new GetObjectCommand({
        Bucket: config.aws.s3.buckets.selfies,
        Key: profile.selfieS3Key,
      }),
    );

    res.setHeader('Content-Type', s3Response.ContentType || 'image/jpeg');
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    if (s3Response.ContentLength) {
      res.setHeader('Content-Length', String(s3Response.ContentLength));
    }
    (s3Response.Body as any).pipe(res);
  });
}

export const customerFaceProfileController = new CustomerFaceProfileController();
