import type { RequestHandler } from 'express';
import type { SearchHotels } from '../../../application/search-hotels';
import { parseHotelQuery } from '../schemas';

export function hotelsHandler(searchHotels: SearchHotels): RequestHandler {
  return async (req, res, next) => {
    try {
      const query = parseHotelQuery(req.query);
      const offers = await searchHotels.execute(query);
      res.json(offers);
    } catch (error) {
      next(error);
    }
  };
}
