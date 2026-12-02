export type SupplierId = 'A' | 'B';

export interface SupplierHotelRecord {
  hotelId: string;
  name: string;
  price: number;
  city: string;
  commissionPct: number;
}

export interface SupplierHotel extends SupplierHotelRecord {
  supplier: SupplierId;
}

export interface HotelOffer {
  name: string;
  price: number;
  supplier: 'Supplier A' | 'Supplier B';
  commissionPct: number;
}

export const SUPPLIER_DISPLAY_NAME: Record<SupplierId, HotelOffer['supplier']> = {
  A: 'Supplier A',
  B: 'Supplier B',
};
