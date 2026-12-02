import { ApplicationFailure, log, proxyActivities } from '@temporalio/workflow';
import type { HotelOffer, SupplierHotel, SupplierId } from '../domain/hotel';
import { normalizeCity } from '../domain/normalize';
import { selectBestOffers } from '../domain/select-best-offers';

const { fetchSupplierOffers, saveOffers } = proxyActivities<{
  fetchSupplierOffers(supplierId: SupplierId, city: string): Promise<SupplierHotel[]>;
  saveOffers(city: string, offers: HotelOffer[]): Promise<number>;
}>({
  startToCloseTimeout: '5 seconds',
  retry: {
    maximumAttempts: 3,
    initialInterval: '200 milliseconds',
    backoffCoefficient: 2,
    maximumInterval: '2 seconds',
    nonRetryableErrorTypes: ['SupplierClientError'],
  },
});

export interface HotelSearchResult {
  count: number;
}

export async function hotelSearchWorkflow(city: string): Promise<HotelSearchResult> {
  const normalizedCity = normalizeCity(city);
  const [supplierA, supplierB] = await Promise.allSettled([
    fetchSupplierOffers('A', normalizedCity),
    fetchSupplierOffers('B', normalizedCity),
  ]);

  if (supplierA.status === 'rejected') {
    log.warn('Supplier A failed; continuing with remaining offers', {
      city: normalizedCity,
      error: errorMessage(supplierA.reason),
    });
  }
  if (supplierB.status === 'rejected') {
    log.warn('Supplier B failed; continuing with remaining offers', {
      city: normalizedCity,
      error: errorMessage(supplierB.reason),
    });
  }

  if (supplierA.status === 'rejected' && supplierB.status === 'rejected') {
    log.error('Both suppliers failed', { city: normalizedCity });
    throw ApplicationFailure.create({
      message: `Both suppliers failed for city ${normalizedCity}`,
      type: 'BothSuppliersFailed',
      nonRetryable: true,
    });
  }

  const offers = selectBestOffers(
    supplierA.status === 'fulfilled' ? supplierA.value : [],
    supplierB.status === 'fulfilled' ? supplierB.value : [],
    normalizedCity,
  );
  const count = await saveOffers(normalizedCity, offers);
  return { count };
}

function errorMessage(reason: unknown): string {
  if (reason instanceof Error) {
    return reason.message;
  }
  return String(reason);
}
