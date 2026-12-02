import { describe, expect, it } from 'vitest';
import type { SupplierHotel } from '../../src/domain/hotel';
import { selectBestOffers } from '../../src/domain/select-best-offers';

function hotel(
  overrides: Partial<SupplierHotel> & Pick<SupplierHotel, 'name' | 'supplier'>,
): SupplierHotel {
  return {
    hotelId: overrides.hotelId ?? `${overrides.supplier}-${overrides.name}`,
    name: overrides.name,
    price: overrides.price ?? 1000,
    city: overrides.city ?? 'delhi',
    commissionPct: overrides.commissionPct ?? 10,
    supplier: overrides.supplier,
  };
}

describe('selectBestOffers', () => {
  it('keeps the cheaper overlapping hotel and hotels that only one supplier returned', () => {
    const selected = selectBestOffers(
      [
        hotel({ hotelId: 'a1', name: 'Holtin', price: 6000, commissionPct: 10, supplier: 'A' }),
        hotel({ hotelId: 'a2', name: 'Radison', price: 5900, commissionPct: 13, supplier: 'A' }),
        hotel({ hotelId: 'a3', name: 'Taj Palace', price: 12000, commissionPct: 8, supplier: 'A' }),
      ],
      [
        hotel({ hotelId: 'b1', name: 'Holtin', price: 5340, commissionPct: 20, supplier: 'B' }),
        hotel({ hotelId: 'b2', name: 'Radison', price: 6200, commissionPct: 11, supplier: 'B' }),
        hotel({ hotelId: 'b3', name: 'Oberoi', price: 15000, commissionPct: 15, supplier: 'B' }),
      ],
      'delhi',
    );

    expect(selected).toEqual([
      { name: 'Holtin', price: 5340, supplier: 'Supplier B', commissionPct: 20 },
      { name: 'Oberoi', price: 15000, supplier: 'Supplier B', commissionPct: 15 },
      { name: 'Radison', price: 5900, supplier: 'Supplier A', commissionPct: 13 },
      { name: 'Taj Palace', price: 12000, supplier: 'Supplier A', commissionPct: 8 },
    ]);
  });

  it('matches hotels by trimmed case-insensitive name and keeps the winner casing', () => {
    const selected = selectBestOffers(
      [hotel({ name: 'Holtin', price: 5000, supplier: 'A' })],
      [hotel({ name: ' holtin ', price: 4000, supplier: 'B' })],
      'delhi',
    );

    expect(selected).toEqual([
      { name: 'holtin', price: 4000, supplier: 'Supplier B', commissionPct: 10 },
    ]);
  });

  it('breaks price ties by lower commission, then by supplier id', () => {
    const byCommission = selectBestOffers(
      [hotel({ name: 'Holtin', price: 5000, commissionPct: 15, supplier: 'A' })],
      [hotel({ name: 'Holtin', price: 5000, commissionPct: 9, supplier: 'B' })],
      'delhi',
    );
    expect(byCommission[0]).toMatchObject({ supplier: 'Supplier B', commissionPct: 9 });

    const bySupplier = selectBestOffers(
      [hotel({ name: 'Holtin', price: 5000, commissionPct: 10, supplier: 'A' })],
      [hotel({ name: 'Holtin', price: 5000, commissionPct: 10, supplier: 'B' })],
      'delhi',
    );
    expect(bySupplier[0]).toMatchObject({ supplier: 'Supplier A' });
  });

  it('ignores other cities, blank names, and non-finite prices', () => {
    const selected = selectBestOffers(
      [
        hotel({ name: 'Holtin', city: 'mumbai', supplier: 'A' }),
        hotel({ name: '   ', supplier: 'A' }),
        hotel({ name: 'Broken', price: Number.NaN, supplier: 'A' }),
      ],
      [hotel({ name: 'Radison', city: 'Delhi', supplier: 'B' })],
      ' delhi ',
    );

    expect(selected).toEqual([
      { name: 'Radison', price: 1000, supplier: 'Supplier B', commissionPct: 10 },
    ]);
  });

  it('returns an empty list for an unknown city', () => {
    expect(
      selectBestOffers(
        [hotel({ name: 'Holtin', supplier: 'A' })],
        [hotel({ name: 'Holtin', supplier: 'B' })],
        'agra',
      ),
    ).toEqual([]);
  });
});
