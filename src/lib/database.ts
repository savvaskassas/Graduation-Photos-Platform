import prisma from './prisma';

export interface HealthCheckResult {
  database: {
    status: 'healthy' | 'unhealthy';
    responseTime: number;
    error?: string;
  };
}

/**
 * Performs a lightweight database connectivity check
 * Uses a simple query to verify the database is responsive
 * @returns HealthCheckResult with database status and response time
 */
export async function checkDatabaseHealth(): Promise<HealthCheckResult> {
  const startTime = Date.now();

  try {
    // Execute a simple query to verify connection
    // Using raw SQL to avoid schema-dependent queries
    await prisma.$queryRaw`SELECT 1`;

    const responseTime = Date.now() - startTime;

    return {
      database: {
        status: 'healthy',
        responseTime,
      },
    };
  } catch (error) {
    const responseTime = Date.now() - startTime;
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error';

    return {
      database: {
        status: 'unhealthy',
        responseTime,
        error: errorMessage,
      },
    };
  }
}

/**
 * Performs a comprehensive readiness check
 * Verifies database is accessible and ready to serve requests
 * @returns true if all checks pass, false otherwise
 */
export async function isReady(): Promise<boolean> {
  try {
    const health = await checkDatabaseHealth();
    return health.database.status === 'healthy';
  } catch {
    return false;
  }
}

/**
 * Gracefully disconnects from the database
 * Call this during application shutdown
 * @returns Promise that resolves when disconnected
 */
export async function disconnectDatabase(): Promise<void> {
  try {
    await prisma.$disconnect();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unknown error during disconnect';
    console.error('Error disconnecting from database:', message);
    throw error;
  }
}
