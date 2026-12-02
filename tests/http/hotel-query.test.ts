import { describe, expect, it } from 'vitest';
import { parseHotelQuery } from '../../src/infrastructure/http/schemas';
import { ValidationError } from '../../src/application/errors';

describe('parseHotelQuery', () => {
  it('accepts a city and an inclusive price range', () => {
    expect(parseHotelQuery({ city: ' Delhi ', minPrice: '1000', maxPrice: '5000' })).toEqual({
      city: 'Delhi',
      minPrice: 1000,
      maxPrice: 5000,
    });
  });

  it('treats empty price bounds as unset', () => {
    expect(parseHotelQuery({ city: 'delhi', minPrice: '', maxPrice: '' })).toEqual({
      city: 'delhi',
    });
  });

  it('rejects a missing city, a negative price, and an inverted range', () => {
    expect(() => parseHotelQuery({})).toThrow(ValidationError);
    expect(() => parseHotelQuery({ city: 'delhi', minPrice: '-1' })).toThrow(ValidationError);
    expect(() => parseHotelQuery({ city: 'delhi', minPrice: '20', maxPrice: '10' })).toThrow(
      expect.objectContaining({
        details: [
          expect.objectContaining({
            path: 'minPrice',
            message: 'minPrice must be less than or equal to maxPrice',
          }),
        ],
      }),
    );
  });
});
