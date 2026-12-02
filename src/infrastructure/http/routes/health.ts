import type { RequestHandler } from 'express';
import type { OfferCache } from '../../../application/ports';
import type { SupplierId } from '../../../domain/hotel';
import type { HotelSupplier } from '../../../application/ports';

export interface HealthDependencies {
  cache: OfferCache;
  suppliers: Record<SupplierId, HotelSupplier>;
  temporal: { probe(): Promise<boolean> };
}

export function healthHandler(deps: HealthDependencies): RequestHandler {
  return async (_req, res) => {
    const [redisUp, temporalUp, supplierA, supplierB] = await Promise.all([
      deps.cache.ping(),
      deps.temporal.probe(),
      deps.suppliers.A.probe(),
      deps.suppliers.B.probe(),
    ]);

    const checks = {
      redis: redisUp ? 'up' : 'down',
      temporal: temporalUp ? 'up' : 'down',
      supplierA,
      supplierB,
    };
    const coreDown = !redisUp || !temporalUp;
    const supplierDown = supplierA === 'down' || supplierB === 'down';
    const status = coreDown ? 'down' : supplierDown ? 'degraded' : 'ok';

    res.status(coreDown ? 503 : 200).json({ status, checks });
  };
}
