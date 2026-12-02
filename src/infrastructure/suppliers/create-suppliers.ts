import type { SupplierId } from '../../domain/hotel';
import { SUPPLIER_A_HOTELS, SUPPLIER_B_HOTELS } from './catalog';
import { MockHotelSupplier } from './mock-hotel-supplier';

export function createMockSuppliers(
  failSupplier: SupplierId | undefined,
): Record<SupplierId, MockHotelSupplier> {
  return {
    A: new MockHotelSupplier('A', SUPPLIER_A_HOTELS, failSupplier),
    B: new MockHotelSupplier('B', SUPPLIER_B_HOTELS, failSupplier),
  };
}
