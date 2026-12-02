import { randomUUID } from 'node:crypto';
import express, { type Express, type Request } from 'express';
import { pinoHttp } from 'pino-http';
import type { SearchHotels } from '../../application/search-hotels';
import type { HotelSupplier, OfferCache } from '../../application/ports';
import type { SupplierId } from '../../domain/hotel';
import type { AppLogger } from '../logger';
import { errorHandler } from './middleware/error-handler';
import { requestId } from './middleware/request-id';
import { healthHandler } from './routes/health';
import { hotelsHandler } from './routes/hotels';
import { supplierHandler } from './routes/suppliers';

export interface AppDependencies {
  logger: AppLogger;
  searchHotels: SearchHotels;
  suppliers: Record<SupplierId, HotelSupplier>;
  cache: OfferCache;
  temporal: { probe(): Promise<boolean> };
}

export function createApp(deps: AppDependencies): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestId);
  app.use(
    pinoHttp({
      logger: deps.logger,
      genReqId: (req, res) => {
        const current = (req as Request).id;
        const id = typeof current === 'string' && current.length > 0 ? current : randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
    }),
  );
  app.use(express.json({ limit: '16kb' }));

  app.get('/health', healthHandler(deps));
  app.get('/api/hotels', hotelsHandler(deps.searchHotels));
  app.get('/supplierA/hotels', supplierHandler(deps.suppliers.A));
  app.get('/supplierB/hotels', supplierHandler(deps.suppliers.B));

  app.use((_req, res) => {
    res.status(404).json({ code: 'NOT_FOUND', message: 'Route not found' });
  });
  app.use(errorHandler(deps.logger));

  return app;
}
