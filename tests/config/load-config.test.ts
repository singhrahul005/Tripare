import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/infrastructure/config';

describe('loadConfig', () => {
  it('applies development defaults', () => {
    const config = loadConfig({});

    expect(config).toMatchObject({
      nodeEnv: 'development',
      port: 3000,
      redisUrl: 'redis://127.0.0.1:6379',
      temporalAddress: '127.0.0.1:7233',
      temporalNamespace: 'default',
      temporalTaskQueue: 'hotel-search',
      offerCacheTtlSeconds: 60,
      logLevel: 'info',
    });
    expect(config.failSupplier).toBeUndefined();
  });

  it('parses a supplier failure switch', () => {
    expect(loadConfig({ FAIL_SUPPLIER: 'B' }).failSupplier).toBe('B');
  });

  it('rejects an invalid supplier failure switch', () => {
    expect(() => loadConfig({ FAIL_SUPPLIER: 'C' })).toThrow(/Invalid configuration/);
  });

  it('requires connection settings in production', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(
      /Missing required environment variables: REDIS_URL, TEMPORAL_ADDRESS, TEMPORAL_NAMESPACE, TEMPORAL_TASK_QUEUE/,
    );
  });

  it('accepts a complete production environment', () => {
    const config = loadConfig({
      NODE_ENV: 'production',
      PORT: '8080',
      REDIS_URL: 'redis://redis:6379',
      TEMPORAL_ADDRESS: 'temporal:7233',
      TEMPORAL_NAMESPACE: 'default',
      TEMPORAL_TASK_QUEUE: 'hotel-search',
      OFFER_CACHE_TTL_SECONDS: '30',
    });

    expect(config.port).toBe(8080);
    expect(config.offerCacheTtlSeconds).toBe(30);
    expect(config.redisUrl).toBe('redis://redis:6379');
  });
});
