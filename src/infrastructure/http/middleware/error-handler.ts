import type { ErrorRequestHandler } from 'express';
import {
  DependencyUnavailableError,
  SuppliersUnavailableError,
  ValidationError,
} from '../../../application/errors';
import { SupplierClientError, SupplierUnavailableError } from '../../../domain/errors';
import type { AppLogger } from '../../logger';

interface HttpErrorBody {
  status: number;
  code: string;
  message: string;
  details?: unknown;
}

export function mapError(error: unknown): HttpErrorBody {
  if (error instanceof ValidationError) {
    return {
      status: 400,
      code: error.code,
      message: error.message,
      details: error.details,
    };
  }
  if (error instanceof SuppliersUnavailableError) {
    return { status: 502, code: error.code, message: error.message };
  }
  if (error instanceof SupplierUnavailableError) {
    return { status: 503, code: 'SUPPLIER_UNAVAILABLE', message: error.message };
  }
  if (error instanceof SupplierClientError) {
    return { status: 400, code: 'SUPPLIER_CLIENT_ERROR', message: error.message };
  }
  if (error instanceof DependencyUnavailableError) {
    return { status: 503, code: error.code, message: error.message };
  }
  return { status: 500, code: 'INTERNAL_ERROR', message: 'Internal server error' };
}

export function errorHandler(logger: AppLogger): ErrorRequestHandler {
  return (error, req, res, _next) => {
    const mapped = mapError(error);
    const level = mapped.status >= 500 ? 'error' : 'warn';
    logger[level]({ err: error, code: mapped.code, requestId: req.id }, mapped.message);
    res.status(mapped.status).json({
      code: mapped.code,
      message: mapped.message,
      ...(mapped.details !== undefined ? { details: mapped.details } : {}),
    });
  };
}
