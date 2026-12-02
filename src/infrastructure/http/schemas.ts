import { z } from 'zod';
import { ValidationError } from '../../application/errors';
import type { SearchHotelsQuery } from '../../application/search-hotels';

const optionalPrice = z.preprocess(
  (value) => (value === undefined || value === '' ? undefined : value),
  z.coerce.number().nonnegative().finite().optional(),
);

export const hotelQuerySchema = z
  .object({
    city: z.string().trim().min(1, 'city is required').max(80),
    minPrice: optionalPrice,
    maxPrice: optionalPrice,
  })
  .refine(
    (value) =>
      value.minPrice === undefined ||
      value.maxPrice === undefined ||
      value.minPrice <= value.maxPrice,
    {
      message: 'minPrice must be less than or equal to maxPrice',
      path: ['minPrice'],
    },
  );

export function parseHotelQuery(input: unknown): SearchHotelsQuery {
  const parsed = hotelQuerySchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(
      'Invalid query',
      parsed.error.issues.map((issue) => ({
        path: issue.path.join('.') || 'query',
        message: issue.message,
      })),
    );
  }

  return {
    city: parsed.data.city,
    ...(parsed.data.minPrice !== undefined ? { minPrice: parsed.data.minPrice } : {}),
    ...(parsed.data.maxPrice !== undefined ? { maxPrice: parsed.data.maxPrice } : {}),
  };
}
