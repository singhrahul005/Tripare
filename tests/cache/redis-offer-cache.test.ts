import Redis from 'ioredis';
import { RedisMemoryServer } from 'redis-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { HotelOffer } from '../../src/domain/hotel';
import { RedisOfferCache } from '../../src/infrastructure/cache/redis-offer-cache';

const delhiOffers: HotelOffer[] = [
  { name: 'Holtin', price: 5340, supplier: 'Supplier B', commissionPct: 20 },
  { name: 'Radison', price: 5900, supplier: 'Supplier A', commissionPct: 13 },
  { name: 'Taj Palace', price: 12000, supplier: 'Supplier A', commissionPct: 8 },
];

describe('RedisOfferCache', () => {
  let server: RedisMemoryServer;
  let redis: Redis;
  let cache: RedisOfferCache;

  beforeAll(async () => {
    server = new RedisMemoryServer();
    redis = new Redis({
      host: await server.getHost(),
      port: await server.getPort(),
      maxRetriesPerRequest: 1,
    });
    cache = new RedisOfferCache(redis, 60);
  });

  afterAll(async () => {
    await redis.quit();
    await server.stop();
  });

  it('stores offers in price order and filters inside Redis', async () => {
    await cache.replace('Delhi', delhiOffers);

    await expect(cache.queryByPrice('delhi')).resolves.toEqual([
      delhiOffers[0],
      delhiOffers[1],
      delhiOffers[2],
    ]);
    await expect(cache.queryByPrice('delhi', { minPrice: 5500, maxPrice: 12000 })).resolves.toEqual(
      [delhiOffers[1], delhiOffers[2]],
    );
    await expect(cache.queryByPrice('delhi', { maxPrice: 5400 })).resolves.toEqual([
      delhiOffers[0],
    ]);
    expect(await cache.ttl('delhi')).toBeGreaterThan(0);
  });

  it('replaces a city without leaving stale hotels and isolates cities', async () => {
    await cache.replace('delhi', delhiOffers);
    await cache.replace('delhi', [delhiOffers[1]!]);
    await cache.replace('mumbai', [
      { name: 'Sea View', price: 4500, supplier: 'Supplier A', commissionPct: 12 },
    ]);

    await expect(cache.queryByPrice('delhi')).resolves.toEqual([delhiOffers[1]]);
    await expect(cache.queryByPrice('mumbai')).resolves.toEqual([
      { name: 'Sea View', price: 4500, supplier: 'Supplier A', commissionPct: 12 },
    ]);
  });

  it('returns an empty list for a city with no offers', async () => {
    await cache.replace('agra', []);

    await expect(cache.queryByPrice('agra')).resolves.toEqual([]);
    expect(await cache.ping()).toBe(true);
  });
});
