import type { Server } from 'http';
import { initConfig, getConfig } from './config';
import { createApp } from './app';
import { checkDatabaseHealth, disconnectDatabase } from './lib/database';
import { disconnectS3 } from './lib/aws';

/**
 * Internal context for managing shutdown state
 */
interface ShutdownContext {
  server: Server | null;
  isShuttingDown: boolean;
}

const shutdownContext: ShutdownContext = {
  server: null,
  isShuttingDown: false,
};

/**
 * Handles graceful shutdown sequence
 * Called on SIGTERM, SIGINT, or uncaught errors
 *
 * Shutdown steps:
 * 1. Stop accepting new HTTP connections
 * 2. Disconnect from database
 * 3. Disconnect from S3 (if used)
 * 4. Exit process
 */
async function gracefulShutdown(signal: string): Promise<void> {
  // Prevent multiple shutdown attempts
  if (shutdownContext.isShuttingDown) {
    console.log('Shutdown already in progress, ignoring signal:', signal);
    return;
  }

  shutdownContext.isShuttingDown = true;
  console.log(`\n⏹️  Received ${signal}, starting graceful shutdown...`);

  // Step 1: Stop accepting new connections
  if (shutdownContext.server) {
    console.log('Closing HTTP server...');
    shutdownContext.server.close(() => {
      console.log('✓ HTTP server closed');
    });

    // Force close after timeout
    setTimeout(() => {
      console.error('Shutdown timeout exceeded, forcing exit');
      process.exit(1);
    }, 30000); // 30 second timeout
  }

  // Step 2: Disconnect from database
  try {
    console.log('Disconnecting from database...');
    await disconnectDatabase();
    console.log('✓ Database disconnected');
  } catch (error) {
    console.error('Error disconnecting from database:', error);
  }

  // Step 3: Disconnect from S3
  try {
    console.log('Disconnecting from S3...');
    await disconnectS3();
    console.log('✓ S3 disconnected');
  } catch (error) {
    console.error('Error disconnecting from S3:', error);
  }

  // Step 4: Exit process
  console.log('👋 Shutdown complete');
  process.exit(0);
}

/**
 * Main application bootstrap
 * Initializes configuration, database, and starts server
 */
async function bootstrap(): Promise<void> {
  try {
    // =====================================================================
    // Step 1: Initialize Configuration
    // =====================================================================
    console.log('🔧 Initializing configuration...');
    const config = initConfig();
    console.log(`✓ Config loaded (${config.env})`);

    // =====================================================================
    // Step 2: Verify Database Connection
    // =====================================================================
    console.log('🔗 Verifying database connection...');
    const dbHealth = await checkDatabaseHealth();
    if (dbHealth.database.status !== 'healthy') {
      throw new Error(
        `Database connection failed: ${dbHealth.database.error}`
      );
    }
    console.log(
      `✓ Database healthy (${dbHealth.database.responseTime}ms response time)`
    );

    // =====================================================================
    // Step 3: Create Express Application
    // =====================================================================
    console.log('🚀 Creating Express application...');
    const app = createApp(config);
    console.log('✓ Express app configured');

    // =====================================================================
    // Step 4: Start HTTP Server
    // =====================================================================
    console.log(`📡 Starting server on port ${config.port}...`);
    const server = app.listen(config.port, () => {
      shutdownContext.server = server;

      // Log startup completed
      console.log('');
      console.log('✨ Application started successfully');
      console.log('═'.repeat(50));
      console.log(`Environment:    ${config.env}`);
      console.log(`Port:           ${config.port}`);
      console.log(`Node:           ${process.version}`);
      console.log(`PID:            ${process.pid}`);
      console.log('═'.repeat(50));
      console.log('');
      console.log('Available endpoints:');
      console.log(`  • GET  /                    (root)`);
      console.log(`  • GET  /api/health          (full check)`);
      console.log(`  • GET  /api/health/live     (liveness probe)`);
      console.log(`  • GET  /api/health/ready    (readiness probe)`);
      console.log('');

      // PM2 specific: Signal that app is ready
      if (process.send) {
        process.send('ready');
      }
    });

    // =====================================================================
    // Step 5: Setup Signal Handlers
    // =====================================================================
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Handle uncaught exceptions
    process.on('uncaughtException', (error: Error) => {
      console.error('💥 Uncaught Exception:', error.message);
      console.error(error.stack);
      gracefulShutdown('uncaughtException').catch(console.error);
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
      console.error('💥 Unhandled Rejection at:', promise);
      console.error('Reason:', reason);
      gracefulShutdown('unhandledRejection').catch(console.error);
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error';
    console.error('❌ Failed to start application:', errorMessage);
    if (error instanceof Error && error.stack) {
      console.error(error.stack);
    }
    process.exit(1);
  }
}

// Start the application
bootstrap().catch((error) => {
  console.error('Fatal bootstrap error:', error);
  process.exit(1);
});
