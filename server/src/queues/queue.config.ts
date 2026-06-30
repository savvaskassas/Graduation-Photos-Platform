import Queue from 'bull';
import Redis from 'ioredis';

const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: null,
};

export const createRedisClient = () => {
  return new Redis(redisConfig);
};

export const createQueue = <T = any>(name: string): Queue.Queue<T> => {
  const queue = new Queue<T>(name, {
    redis: redisConfig,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
      removeOnComplete: 100,
      removeOnFail: 200,
    },
  });

  // Handle connection errors gracefully
  queue.on('error', (error) => {
    console.error(`Queue "${name}" error:`, error.message);
  });

  return queue;
};
