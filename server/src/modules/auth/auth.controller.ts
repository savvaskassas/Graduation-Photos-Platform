import { Response } from 'express';
import { AuthRequest } from '../../types';
import { authService } from './auth.service';
import { registerSchema, loginSchema } from './auth.validation';
import { asyncHandler } from '../../utils/errors';
import { sendSuccess, sendError } from '../../utils/response';
import { z } from 'zod';

export class AuthController {
  register = asyncHandler(async (req: AuthRequest, res: Response) => {
    try {
      const validatedData = registerSchema.parse(req.body);
      const result = await authService.register(validatedData);

      sendSuccess(
        res,
        'Registration successful',
        result,
        201
      );
    } catch (error) {
      if (error instanceof z.ZodError) {
        return sendError(res, error.errors[0].message, 400);
      }
      throw error;
    }
  });

  login = asyncHandler(async (req: AuthRequest, res: Response) => {
    try {
      const validatedData = loginSchema.parse(req.body);
      const result = await authService.login(validatedData);

      sendSuccess(res, 'Login successful', result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return sendError(res, error.errors[0].message, 400);
      }
      throw error;
    }
  });

  getCurrentUser = asyncHandler(async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return sendError(res, 'User not authenticated', 401);
    }

    const user = await authService.getCurrentUser(req.user.userId);
    sendSuccess(res, 'User retrieved successfully', { user });
  });
}

export const authController = new AuthController();
