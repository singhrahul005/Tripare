import path from 'node:path';
import { WorkflowFailedError } from '@temporalio/client';
import { TestWorkflowEnvironment } from '@temporalio/testing';
import { Worker } from '@temporalio/worker';
import { ApplicationFailure } from '@temporalio/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { HotelOffer, SupplierHotel } from '../../src/domain/hotel';
import { hotelSearchWorkflow } from '../../src/workflows/hotel-search.workflow';

const workflowsPath = path.join(process.cwd(), 'src/workflows/hotel-search.workflow.ts');

const holtinA: SupplierHotel = {
  hotelId: 'a1',
  name: 'Holtin',
  price: 6000,
  city: 'delhi',
  commissionPct: 10,
  supplier: 'A',
};
const holtinB: SupplierHotel = {
  hotelId: 'b1',
  name: 'Holtin',
  price: 5340,
  city: 'delhi',
  commissionPct: 20,
  supplier: 'B',
};
const radisonA: SupplierHotel = {
  hotelId: 'a2',
  name: 'Radison',
  price: 5900,
  city: 'delhi',
  commissionPct: 13,
  supplier: 'A',
};
const oberoiB: SupplierHotel = {
  hotelId: 'b3',
  name: 'Oberoi',
  price: 15000,
  city: 'delhi',
  commissionPct: 15,
  supplier: 'B',
};

describe('hotelSearchWorkflow', () => {
  let env: TestWorkflowEnvironment;

  beforeAll(async () => {
    env = await TestWorkflowEnvironment.createTimeSkipping();
  });

  afterAll(async () => {
    await env.teardown();
  });

  async function execute(
    activities: {
      fetchSupplierOffers(supplierId: 'A' | 'B', city: string): Promise<SupplierHotel[]>;
      saveOffers(city: string, offers: HotelOffer[]): Promise<number>;
    },
    city = 'delhi',
  ): Promise<{ result: { count: number }; saved: HotelOffer[] }> {
    const saved: HotelOffer[] = [];
    const taskQueue = `hotel-search-test-${Math.random().toString(36).slice(2)}`;
    const worker = await Worker.create({
      connection: env.nativeConnection,
      taskQueue,
      workflowsPath,
      activities: {
        fetchSupplierOffers: (supplierId: 'A' | 'B', offerCity: string) =>
          activities.fetchSupplierOffers(supplierId, offerCity),
        saveOffers: async (savedCity: string, offers: HotelOffer[]) => {
          saved.push(...offers);
          return activities.saveOffers(savedCity, offers);
        },
      },
    });

    const result = await worker.runUntil(
      env.client.workflow.execute(hotelSearchWorkflow, {
        taskQueue,
        workflowId: `hotel-search-${taskQueue}`,
        args: [city],
      }),
    );

    return { result, saved };
  }

  it('dedupes overlapping hotels and saves the best offer per name', async () => {
    const result = await execute({
      fetchSupplierOffers: (supplierId) =>
        Promise.resolve(supplierId === 'A' ? [holtinA, radisonA] : [holtinB, oberoiB]),
      saveOffers: (_city, offers) => Promise.resolve(offers.length),
    });

    expect(result.result).toEqual({ count: 3 });
    expect(result.saved).toEqual([
      { name: 'Holtin', price: 5340, supplier: 'Supplier B', commissionPct: 20 },
      { name: 'Oberoi', price: 15000, supplier: 'Supplier B', commissionPct: 15 },
      { name: 'Radison', price: 5900, supplier: 'Supplier A', commissionPct: 13 },
    ]);
  });

  it('keeps the healthy supplier when the other supplier fails', async () => {
    const result = await execute({
      fetchSupplierOffers: (supplierId) => {
        if (supplierId === 'A') {
          return Promise.reject(new Error('supplier A is down'));
        }
        return Promise.resolve([oberoiB]);
      },
      saveOffers: (_city, offers) => Promise.resolve(offers.length),
    });

    expect(result.saved).toEqual([
      { name: 'Oberoi', price: 15000, supplier: 'Supplier B', commissionPct: 15 },
    ]);
  });

  it('fails when both suppliers fail', async () => {
    const error = await execute({
      fetchSupplierOffers: () => Promise.reject(new Error('supplier down')),
      saveOffers: (_city, offers) => Promise.resolve(offers.length),
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(WorkflowFailedError);
    expect(failureType(error)).toBe('BothSuppliersFailed');
  });
});

function failureType(error: unknown): string | undefined {
  const seen = new Set<unknown>();
  let current: unknown = error;
  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current);
    if (current instanceof ApplicationFailure) {
      return current.type ?? undefined;
    }
    current = 'cause' in current ? (current as { cause?: unknown }).cause : undefined;
  }
  return undefined;
}
