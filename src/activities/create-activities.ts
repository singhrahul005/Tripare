import { Context, log } from '@temporalio/activity';
import type { HotelSupplier, OfferCache } from '../application/ports';
import { SupplierClientError } from '../domain/errors';
import type { HotelOffer, SupplierHotel, SupplierId } from '../domain/hotel';

export interface ActivityDependencies {
  suppliers: Record<SupplierId, HotelSupplier>;
  cache: OfferCache;
}

function currentWorkflowId(): string {
  return Context.current().info.workflowExecution?.workflowId ?? 'unknown';
}

export function createActivities(deps: ActivityDependencies) {
  return {
    async fetchSupplierOffers(supplierId: SupplierId, city: string): Promise<SupplierHotel[]> {
      const workflowId = currentWorkflowId();
      const supplier = deps.suppliers[supplierId];
      if (!supplier) {
        throw new SupplierClientError(`Unknown supplier ${supplierId}`);
      }

      log.info('Fetching supplier offers', { supplierId, city, workflowId });

      try {
        const offers = await supplier.fetchHotels(city);
        log.info('Fetched supplier offers', {
          supplierId,
          city,
          count: offers.length,
          workflowId,
        });
        return offers;
      } catch (error) {
        log.error('Supplier fetch failed', {
          supplierId,
          city,
          workflowId,
          error: error instanceof Error ? error.message : String(error),
        });
        throw error;
      }
    },

    async saveOffers(city: string, offers: HotelOffer[]): Promise<number> {
      const workflowId = currentWorkflowId();
      log.info('Saving offers', { city, count: offers.length, workflowId });
      await deps.cache.replace(city, offers);
      log.info('Saved offers', { city, count: offers.length, workflowId });
      return offers.length;
    },
  };
}
