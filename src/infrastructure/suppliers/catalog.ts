import type { SupplierHotelRecord } from '../../domain/hotel';

export const SUPPLIER_A_HOTELS: readonly SupplierHotelRecord[] = [
  { hotelId: 'a1', name: 'Holtin', price: 6000, city: 'delhi', commissionPct: 10 },
  { hotelId: 'a2', name: 'Radison', price: 5900, city: 'delhi', commissionPct: 13 },
  { hotelId: 'a3', name: 'Taj Palace', price: 12000, city: 'delhi', commissionPct: 8 },
  { hotelId: 'a4', name: 'Sea View', price: 4500, city: 'mumbai', commissionPct: 12 },
];

export const SUPPLIER_B_HOTELS: readonly SupplierHotelRecord[] = [
  { hotelId: 'b1', name: 'Holtin', price: 5340, city: 'delhi', commissionPct: 20 },
  { hotelId: 'b2', name: 'Radison', price: 6200, city: 'delhi', commissionPct: 11 },
  { hotelId: 'b3', name: 'Oberoi', price: 15000, city: 'delhi', commissionPct: 15 },
  { hotelId: 'b4', name: 'Sea View', price: 4700, city: 'mumbai', commissionPct: 9 },
  { hotelId: 'b5', name: 'Gateway', price: 8000, city: 'mumbai', commissionPct: 10 },
];
