import { normalizeCity } from '../domain/normalize';
import type { HotelOffer } from '../domain/hotel';
import { DependencyUnavailableError, SuppliersUnavailableError } from './errors';
import type { HotelSearchOrchestrator, OfferCache } from './ports';

export interface SearchHotelsQuery {
  city: string;
  minPrice?: number;
  maxPrice?: number;
}

export class SearchHotels {
  constructor(
    private readonly orchestrator: HotelSearchOrchestrator,
    private readonly cache: OfferCache,
  ) {}

  async execute(query: SearchHotelsQuery): Promise<HotelOffer[]> {
    const city = normalizeCity(query.city);
    try {
      await this.orchestrator.run(city);
      return await this.cache.queryByPrice(city, {
        minPrice: query.minPrice,
        maxPrice: query.maxPrice,
      });
    } catch (error) {
      if (
        error instanceof SuppliersUnavailableError ||
        error instanceof DependencyUnavailableError
      ) {
        throw error;
      }
      throw new DependencyUnavailableError('Hotel search failed');
    }
  }
}
