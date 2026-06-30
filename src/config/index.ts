import { parseEnvironment } from './env';
import type { AppConfig } from '../types/config';

let config: AppConfig | null = null;

/**
 * Initializes the application configuration
 * Must be called once during application startup, before any other modules use the config
 * @returns The validated AppConfig object
 * @throws Error if environment variables are invalid or missing
 */
export function initConfig(): AppConfig {
  if (config) {
    console.warn('Config already initialized. Skipping re-initialization.');
    return config;
  }

  try {
    config = parseEnvironment();
    return config;
  } catch (error) {
    console.error('Failed to initialize configuration:', error);
    process.exit(1);
  }
}

/**
 * Gets the current application configuration
 * Must call initConfig() first during startup
 * @returns The validated AppConfig object
 * @throws Error if initConfig() has not been called yet
 */
export function getConfig(): AppConfig {
  if (!config) {
    throw new Error(
      'Config not initialized. Call initConfig() during application startup before accessing config.'
    );
  }
  return config;
}

export type { AppConfig } from '../types/config';
export type { NodeEnv } from '../types/config';
