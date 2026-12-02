import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import pino from 'pino';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SearchHotels } from '../../src/application/search-hotels';
import type { HotelSupplier, OfferCache } from '../../src/application/ports';
import type { HotelOffer, SupplierHotelRecord, SupplierId } from '../../src/domain/hotel';
import { SupplierUnavailableError } from '../../src/domain/errors';
import { createApp, type AppDependencies } from '../../src/infrastructure/http/app';

const logger = pino({ level: 'silent' });

const sampleOffer: HotelOffer = {
  name: 'Holtin',
  price: 5340,
  supplier: 'Supplier B',
  commissionPct: 20,
};

const supplierRecord: SupplierHotelRecord = {
  hotelId: 'a1',
  name: 'Holtin',
  price: 6000,
  city: 'delhi',
  commissionPct: 10,
};

function supplier(id: SupplierId, status: 'up' | 'down'): HotelSupplier {
  return {
    id,
    probe: () => Promise.resolve(status),
    list: () =>
      status === 'down'
        ? Promise.reject(new SupplierUnavailableError(id))
        : Promise.resolve([{ ...supplierRecord }]),
    fetchHotels: () => Promise.resolve([]),
  };
}

function cache(ready: boolean, offers: HotelOffer[] = []): OfferCache {
  return {
    replace: () => Promise.resolve(),
    queryByPrice: () => Promise.resolve(offers),
    ping: () => Promise.resolve(ready),
  };
}

function dependencies(overrides: Partial<AppDependencies> = {}): AppDependencies {
  return {
    logger,
    searchHotels: new SearchHotels({ run: () => Promise.resolve() }, cache(true, [sampleOffer])),
    suppliers: { A: supplier('A', 'up'), B: supplier('B', 'up') },
    cache: cache(true),
    temporal: { probe: () => Promise.resolve(true) },
    ...overrides,
  };
}

describe('HTTP API', () => {
  const servers: Server[] = [];

  afterEach(async () => {
    await Promise.all(
      servers.splice(0).map(
        (server) =>
          new Promise<void>((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
          }),
      ),
    );
  });

  async function start(deps: AppDependencies): Promise<string> {
    const server = createApp(deps).listen(0, '127.0.0.1');
    servers.push(server);
    await new Promise<void>((resolve) => {
      server.once('listening', () => resolve());
    });
    const address = server.address() as AddressInfo;
    return `http://127.0.0.1:${address.port}`;
  }

  it('returns deduped offers after the workflow and sets a request id', async () => {
    const run = vi.fn(() => Promise.resolve());
    const baseUrl = await start(
      dependencies({
        searchHotels: new SearchHotels({ run }, cache(true, [sampleOffer])),
      }),
    );

    const response = await fetch(`${baseUrl}/api/hotels?city=Delhi`);

    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBeTruthy();
    await expect(response.json()).resolves.toEqual([sampleOffer]);
    expect(run).toHaveBeenCalledWith('delhi');
  });

  it('returns 400 for an invalid query without starting a workflow', async () => {
    const run = vi.fn(() => Promise.resolve());
    const baseUrl = await start(
      dependencies({
        searchHotels: new SearchHotels({ run }, cache(true)),
      }),
    );

    const response = await fetch(`${baseUrl}/api/hotels?minPrice=10&maxPrice=1`);
    const body = (await response.json()) as { code: string };

    expect(response.status).toBe(400);
    expect(body.code).toBe('VALIDATION_ERROR');
    expect(run).not.toHaveBeenCalled();
  });

  it('reports degraded health when one supplier is down and 503 when Redis is down', async () => {
    const degradedUrl = await start(
      dependencies({
        suppliers: { A: supplier('A', 'down'), B: supplier('B', 'up') },
      }),
    );
    const degraded = await fetch(`${degradedUrl}/health`);
    expect(degraded.status).toBe(200);
    await expect(degraded.json()).resolves.toMatchObject({
      status: 'degraded',
      checks: { supplierA: 'down', supplierB: 'up', redis: 'up', temporal: 'up' },
    });

    const downUrl = await start(dependencies({ cache: cache(false) }));
    const down = await fetch(`${downUrl}/health`);
    expect(down.status).toBe(503);
    await expect(down.json()).resolves.toMatchObject({
      status: 'down',
      checks: { redis: 'down' },
    });
  });

  it('serves the supplier catalog and a 503 when that supplier is failed', async () => {
    const baseUrl = await start(dependencies());
    const catalog = await fetch(`${baseUrl}/supplierA/hotels?city=delhi`);
    expect(catalog.status).toBe(200);
    await expect(catalog.json()).resolves.toEqual([supplierRecord]);

    const failedUrl = await start(
      dependencies({ suppliers: { A: supplier('A', 'down'), B: supplier('B', 'up') } }),
    );
    const failed = await fetch(`${failedUrl}/supplierA/hotels`);
    expect(failed.status).toBe(503);
    await expect(failed.json()).resolves.toMatchObject({ code: 'SUPPLIER_UNAVAILABLE' });
  });

  it('returns 404 for an unknown route', async () => {
    const baseUrl = await start(dependencies());
    const response = await fetch(`${baseUrl}/missing`);
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      code: 'NOT_FOUND',
      message: 'Route not found',
    });
  });
});
