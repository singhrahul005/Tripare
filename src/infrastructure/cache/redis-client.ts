import Redis from 'ioredis';
import type { AppLogger } from '../logger';

export function createRedisClient(url: string, logger: AppLogger): Redis {
  const redis = new Redis(url, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
  });

  redis.on('error', (error: Error) => {
    logger.error({ err: error }, 'redis client error');
  });

  return redis;
}
