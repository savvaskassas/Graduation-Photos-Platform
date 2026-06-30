import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';
import { sendError } from '../utils/response';
import { config } from '../config';

export const errorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (err instanceof AppError && err.isOperational) {
    return sendError(res, err.message, err.statusCode);
  }

  // ALWAYS log unexpected errors (critical for production debugging)
  console.error('=== UNHANDLED ERROR ===');
  console.error('Timestamp:', new Date().toISOString());
  console.error('Path:', req.method, req.path);
  console.error('Error name:', err.name);
  console.error('Error message:', err.message);
  console.error('Error code:', (err as any).code);
  console.error('Full error object:', JSON.stringify(err, null, 2));
  console.error('Stack trace:');
  console.error(err.stack);
  console.error('========================');

  // Don't leak error details in production
  return sendError(res, 'Something went wrong', 500);
};

export const notFoundHandler = (req: Request, res: Response) => {
  sendError(res, `Route ${req.originalUrl} not found`, 404);
};
