import express, { Request, Response, Router } from 'express';
import { checkDatabaseHealth, isReady } from '../lib/database';
import { getConfig } from '../config';

export const healthRouter: Router = express.Router();

/**
 * GET /api/health/live
 * Liveness probe - is the application running?
 * Used by load balancers and monitoring systems
 *
 * Status: Always 200 if server is running
 * Usage: Load balancer health checks, uptime monitoring
 */
healthRouter.get('/live', (req: Request, res: Response) => {
  res.json({
    status: 'alive',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

/**
 * GET /api/health/ready
 * Readiness probe - is the application ready to serve requests?
 * Used by orchestration tools and load balancers to route traffic
 *
 * Status: 200 if ready, 503 if not ready
 * Usage: Container orchestration, traffic routing
 */
healthRouter.get('/ready', async (req: Request, res: Response) => {
  try {
    const ready = await isReady();

    if (!ready) {
      return res.status(503).json({
        status: 'not ready',
        timestamp: new Date().toISOString(),
      });
    }

    res.json({
      status: 'ready',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error';
    res.status(503).json({
      status: 'not ready',
      error: errorMessage,
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * GET /api/health
 * Full health check - detailed status including all system components
 * Used by monitoring dashboards and debugging
 *
 * Status: 200 if healthy, 503 if unhealthy
 * Response: Includes uptime, environment, database status
 */
healthRouter.get('/', async (req: Request, res: Response) => {
  try {
    const config = getConfig();
    const [dbHealth, ready] = await Promise.all([
      checkDatabaseHealth(),
      isReady(),
    ]);

    const statusCode = ready ? 200 : 503;

    res.status(statusCode).json({
      status: ready ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: config.env,
      database: dbHealth.database,
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error';
    res.status(503).json({
      status: 'unhealthy',
      error: errorMessage,
      timestamp: new Date().toISOString(),
    });
  }
});
