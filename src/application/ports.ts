import type { HotelOffer, SupplierHotel, SupplierHotelRecord, SupplierId } from '../domain/hotel';

export interface HotelSupplier {
  readonly id: SupplierId;
  list(city?: string): Promise<SupplierHotelRecord[]>;
  fetchHotels(city: string): Promise<SupplierHotel[]>;
  probe(): Promise<'up' | 'down'>;
}

export interface PriceRange {
  minPrice?: number;
  maxPrice?: number;
}

export interface OfferCache {
  replace(city: string, offers: readonly HotelOffer[]): Promise<void>;
  queryByPrice(city: string, range?: PriceRange): Promise<HotelOffer[]>;
  ping(): Promise<boolean>;
}

export interface HotelSearchOrchestrator {
  run(city: string): Promise<void>;
}
