import express, { Express } from 'express';
import cors from 'cors';
import type { AppConfig } from '../types/config';
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFound';
import { healthRouter } from './routes/health';

/**
 * Creates and configures the Express application
 * Sets up middleware, routes, and error handling
 *
 * @param config Application configuration
 * @returns Configured Express app
 */
export function createApp(config: AppConfig): Express {
  const app = express();

  // =========================================================================
  // Trust Proxy (for X-Forwarded-For headers from load balancer)
  // =========================================================================
  if (config.env === 'production') {
    app.set('trust proxy', 1);
  }

  // =========================================================================
  // Body Parser Middleware
  // =========================================================================
  app.use(
    express.json({
      limit: `${config.uploadMaxSize}b`,
    })
  );

  app.use(
    express.urlencoded({
      limit: `${config.uploadMaxSize}b`,
      extended: true,
    })
  );

  // =========================================================================
  // CORS Middleware
  // =========================================================================
  app.use(
    cors({
      origin: config.clientUrl,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      optionsSuccessStatus: 200,
    })
  );

  // =========================================================================
  // Request Logging Middleware (development only)
  // =========================================================================
  if (config.env !== 'production') {
    app.use((req, res, next) => {
      const timestamp = new Date().toISOString();
      console.log(`[${timestamp}] ${req.method.padEnd(6)} ${req.path}`);
      next();
    });
  }

  // =========================================================================
  // Response Locals (for access in handlers)
  // =========================================================================
  app.use((req, res, next) => {
    res.locals.config = config;
    next();
  });

  // =========================================================================
  // Health Check Routes
  // =========================================================================
  app.use('/api/health', healthRouter);

  // =========================================================================
  // Root Endpoint
  // =========================================================================
  app.get('/', (req, res) => {
    res.json({
      message: 'API Server',
      environment: config.env,
      version: '1.0.0',
    });
  });

  // =========================================================================
  // Application Routes (add yours here)
  // =========================================================================
  // Example:
  // app.use('/api/users', userRouter);
  // app.use('/api/files', fileRouter);
  // app.use('/api/products', productRouter);

  // =========================================================================
  // 404 Handler
  // =========================================================================
  app.use(notFoundHandler);

  // =========================================================================
  // Error Handler (must be last)
  // =========================================================================
  app.use(errorHandler);

  return app;
}
