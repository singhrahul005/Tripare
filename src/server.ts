import { Client, Connection } from '@temporalio/client';
import { SearchHotels } from './application/search-hotels';
import { RedisOfferCache } from './infrastructure/cache/redis-offer-cache';
import { createRedisClient } from './infrastructure/cache/redis-client';
import { loadConfig } from './infrastructure/config';
import { createApp } from './infrastructure/http/app';
import { createLogger, type AppLogger } from './infrastructure/logger';
import { retry } from './infrastructure/retry';
import { createMockSuppliers } from './infrastructure/suppliers/create-suppliers';
import { createTemporalProbe } from './infrastructure/temporal/probe';
import { TemporalHotelSearch } from './infrastructure/temporal/temporal-hotel-search';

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

  const connection = await connectTemporal(config.temporalAddress, logger);
  const client = new Client({ connection, namespace: config.temporalNamespace });
  const searchHotels = new SearchHotels(
    new TemporalHotelSearch(client, config.temporalTaskQueue, logger),
    cache,
  );
  const app = createApp({
    logger,
    searchHotels,
    suppliers,
    cache,
    temporal: createTemporalProbe(client),
  });

  const server = app.listen(config.port, () => {
    logger.info({ port: config.port }, 'api listening');
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info({ signal }, 'api shutting down');
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await connection.close();
    await redis.quit();
  };

  const onSignal = (signal: string): void => {
    shutdown(signal)
      .then(() => {
        process.exit(0);
      })
      .catch((error: unknown) => {
        logger.error({ err: error }, 'api shutdown failed');
        process.exit(1);
      });
  };

  process.on('SIGINT', () => {
    onSignal('SIGINT');
  });
  process.on('SIGTERM', () => {
    onSignal('SIGTERM');
  });
}

async function connectTemporal(address: string, logger: AppLogger): Promise<Connection> {
  let connection: Connection | undefined;
  await retry(
    async () => {
      connection = await Connection.connect({ address });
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
    throw new Error('Temporal connection was not established');
  }
  return connection;
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
