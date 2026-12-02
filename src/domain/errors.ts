import type { SupplierId } from './hotel';

export class SupplierClientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SupplierClientError';
  }
}

export class SupplierUnavailableError extends Error {
  constructor(readonly supplierId: SupplierId) {
    super(`Supplier ${supplierId} is unavailable`);
    this.name = 'SupplierUnavailableError';
  }
}
