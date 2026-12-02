import type { HotelSupplier } from '../../application/ports';
import type { SupplierHotel, SupplierHotelRecord, SupplierId } from '../../domain/hotel';
import { SupplierUnavailableError } from '../../domain/errors';
import { normalizeCity } from '../../domain/normalize';

export class MockHotelSupplier implements HotelSupplier {
  constructor(
    readonly id: SupplierId,
    private readonly records: readonly SupplierHotelRecord[],
    private readonly failedSupplier: SupplierId | undefined,
  ) {}

  probe(): Promise<'up' | 'down'> {
    return Promise.resolve(this.failedSupplier === this.id ? 'down' : 'up');
  }

  list(city?: string): Promise<SupplierHotelRecord[]> {
    this.assertAvailable();
    return Promise.resolve(this.filter(city).map((record) => ({ ...record })));
  }

  fetchHotels(city: string): Promise<SupplierHotel[]> {
    this.assertAvailable();
    return Promise.resolve(this.filter(city).map((record) => ({ ...record, supplier: this.id })));
  }

  private filter(city?: string): SupplierHotelRecord[] {
    if (city === undefined || city.trim() === '') {
      return [...this.records];
    }
    const normalized = normalizeCity(city);
    return this.records.filter((record) => normalizeCity(record.city) === normalized);
  }

  private assertAvailable(): void {
    if (this.failedSupplier === this.id) {
      throw new SupplierUnavailableError(this.id);
    }
  }
}
