import type { RequestHandler } from 'express';
import type { HotelSupplier } from '../../../application/ports';

export function supplierHandler(supplier: HotelSupplier): RequestHandler {
  return async (req, res, next) => {
    try {
      const city = typeof req.query.city === 'string' ? req.query.city : undefined;
      const hotels = await supplier.list(city);
      res.json(hotels);
    } catch (error) {
      next(error);
    }
  };
}
