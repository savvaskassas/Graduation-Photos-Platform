import { Request, Response } from 'express';

/**
 * 404 Not Found handler middleware
 * Handles all unmatched routes
 * Must be registered after all other routes
 *
 * @param req Express request
 * @param res Express response
 */
export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: 'Not Found',
    message: `No route found for ${req.method} ${req.path}`,
    statusCode: 404,
    timestamp: new Date().toISOString(),
  });
}
