import { z } from 'zod';
import type { SupplierId } from '../domain/hotel';

const optionalEnum = z.preprocess(
  (value) => (value === undefined || value === '' ? undefined : value),
  z.enum(['A', 'B']).optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  REDIS_URL: z.string().min(1).default('redis://127.0.0.1:6379'),
  TEMPORAL_ADDRESS: z.string().min(1).default('127.0.0.1:7233'),
  TEMPORAL_NAMESPACE: z.string().min(1).default('default'),
  TEMPORAL_TASK_QUEUE: z.string().min(1).default('hotel-search'),
  OFFER_CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(60),
  FAIL_SUPPLIER: optionalEnum,
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  redisUrl: string;
  temporalAddress: string;
  temporalNamespace: string;
  temporalTaskQueue: string;
  offerCacheTtlSeconds: number;
  failSupplier?: SupplierId;
  logLevel: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace';
}

const productionRequired = [
  'REDIS_URL',
  'TEMPORAL_ADDRESS',
  'TEMPORAL_NAMESPACE',
  'TEMPORAL_TASK_QUEUE',
] as const;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  if (env.NODE_ENV === 'production') {
    const missing = productionRequired.filter((key) => env[key] === undefined || env[key] === '');
    if (missing.length > 0) {
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }
  }

  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid configuration: ${details}`);
  }

  return {
    nodeEnv: parsed.data.NODE_ENV,
    port: parsed.data.PORT,
    redisUrl: parsed.data.REDIS_URL,
    temporalAddress: parsed.data.TEMPORAL_ADDRESS,
    temporalNamespace: parsed.data.TEMPORAL_NAMESPACE,
    temporalTaskQueue: parsed.data.TEMPORAL_TASK_QUEUE,
    offerCacheTtlSeconds: parsed.data.OFFER_CACHE_TTL_SECONDS,
    ...(parsed.data.FAIL_SUPPLIER ? { failSupplier: parsed.data.FAIL_SUPPLIER } : {}),
    logLevel: parsed.data.LOG_LEVEL,
  };
}
