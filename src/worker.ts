import path from 'node:path';
import { NativeConnection, Worker } from '@temporalio/worker';
import { createActivities } from './activities/create-activities';
import { RedisOfferCache } from './infrastructure/cache/redis-offer-cache';
import { createRedisClient } from './infrastructure/cache/redis-client';
import { loadConfig } from './infrastructure/config';
import { createLogger, type AppLogger } from './infrastructure/logger';
import { retry } from './infrastructure/retry';
import { createMockSuppliers } from './infrastructure/suppliers/create-suppliers';

function workflowPath(): string {
  const extension = __filename.endsWith('.ts') ? '.ts' : '.js';
  return path.join(__dirname, 'workflows', `hotel-search.workflow${extension}`);
}

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config);
  const redis = createRedisClient(config.redisUrl, logger);
  const cache = new RedisOfferCache(redis, config.offerCacheTtlSeconds);
  const suppliers = createMockSuppliers(config.failSupplier);

  await retry(
    async () => {
      const ready = await cache.ping();
      if (!ready) {
        throw new Error('Redis ping failed');
      }
    },
    {
      attempts: 10,
      delayMs: 1000,
      onError: (error, attempt) => {
        logger.warn({ err: error, attempt }, 'redis is not ready');
      },
    },
  );

  const connection = await connectWorker(config.temporalAddress, logger);
  const worker = await Worker.create({
    connection,
    namespace: config.temporalNamespace,
    taskQueue: config.temporalTaskQueue,
    workflowsPath: workflowPath(),
    activities: createActivities({ suppliers, cache }),
  });

  logger.info({ taskQueue: config.temporalTaskQueue }, 'worker started');

  const shutdown = (): void => {
    logger.info('worker shutting down');
    worker.shutdown();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  try {
    await worker.run();
  } finally {
    await connection.close();
    await redis.quit();
  }
}

async function connectWorker(address: string, logger: AppLogger): Promise<NativeConnection> {
  let connection: NativeConnection | undefined;
  await retry(
    async () => {
      connection = await NativeConnection.connect({ address });
    },
    {
      attempts: 10,
      delayMs: 1000,
      onError: (error, attempt) => {
        logger.warn({ err: error, attempt, address }, 'temporal is not ready');
      },
    },
  );
  if (!connection) {
    throw new Error('Temporal worker connection was not established');
  }
  return connection;
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
