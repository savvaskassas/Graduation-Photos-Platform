import express, { Request, Response, NextFunction } from 'express';
import { getConfig } from '../config';

/**
 * Standard error response structure
 */
interface ErrorResponse {
  error: string;
  message?: string;
  statusCode: number;
  timestamp: string;
  path?: string;
  requestId?: string;
}

/**
 * Extended Error type with optional status code
 */
interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

/**
 * Central error handler middleware
 * Must be registered after all other middleware and routes
 *
 * @param err The error that occurred
 * @param req Express request
 * @param res Express response
 * @param _next Next middleware (required for error handlers)
 */
export function errorHandler(
  err: AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const config = getConfig();

  // Extract error information
  const statusCode = err.statusCode || err.code === 'VALIDATION_ERROR' ? 400 : 500;
  const errorMessage = err.message || 'Internal Server Error';
  const timestamp = new Date().toISOString();

  // Log error
  const logEntry = {
    timestamp,
    method: req.method,
    path: req.path,
    statusCode,
    error: errorMessage,
    stack: err.stack,
  };

  if (statusCode >= 500) {
    console.error('Server error:', logEntry);
  } else if (statusCode >= 400) {
    console.warn('Client error:', logEntry);
  }

  // Build response
  const response: ErrorResponse = {
    error:
      statusCode >= 500
        ? 'Internal Server Error'
        : 'Request Failed',
    statusCode,
    timestamp,
    path: req.path,
  };

  // Include message details in non-production
  if (config.env !== 'production') {
    response.message = errorMessage;
  }

  // Include request ID if available
  if (req.id) {
    response.requestId = req.id;
  }

  // Send response
  res.status(statusCode).json(response);
}

/**
 * Async error wrapper for route handlers
 * Catches errors in async functions and passes to error handler
 *
 * Usage:
 * router.get('/path', asyncHandler(async (req, res) => {
 *   const data = await someAsyncOperation();
 *   res.json(data);
 * }));
 *
 * @param fn Async route handler
 * @returns Express middleware
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Creates a validation error
 * Used for request validation failures
 *
 * @param message Error message
 * @returns Error with status code 400
 */
export function createValidationError(message: string): AppError {
  const error = new Error(message) as AppError;
  error.statusCode = 400;
  error.code = 'VALIDATION_ERROR';
  return error;
}

/**
 * Creates a not found error
 * Used when a resource is not found
 *
 * @param resource Resource name
 * @returns Error with status code 404
 */
export function createNotFoundError(resource: string): AppError {
  const error = new Error(`${resource} not found`) as AppError;
  error.statusCode = 404;
  return error;
}

/**
 * Creates an unauthorized error
 * Used when user is not authenticated
 *
 * @param message Error message
 * @returns Error with status code 401
 */
export function createUnauthorizedError(message: string = 'Unauthorized'): AppError {
  const error = new Error(message) as AppError;
  error.statusCode = 401;
  return error;
}

/**
 * Creates a forbidden error
 * Used when user lacks permissions
 *
 * @param message Error message
 * @returns Error with status code 403
 */
export function createForbiddenError(message: string = 'Forbidden'): AppError {
  const error = new Error(message) as AppError;
  error.statusCode = 403;
  return error;
}
