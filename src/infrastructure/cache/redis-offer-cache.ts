import type Redis from 'ioredis';
import type { OfferCache, PriceRange } from '../../application/ports';
import type { HotelOffer } from '../../domain/hotel';
import { normalizeCity } from '../../domain/normalize';

function serializeOffer(offer: HotelOffer): string {
  return JSON.stringify({
    name: offer.name,
    price: offer.price,
    supplier: offer.supplier,
    commissionPct: offer.commissionPct,
  });
}

function parseOffer(member: string): HotelOffer {
  const parsed: unknown = JSON.parse(member);
  if (!isHotelOffer(parsed)) {
    throw new Error('Cached hotel offer is invalid');
  }
  return parsed;
}

function isHotelOffer(value: unknown): value is HotelOffer {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const offer = value as Record<string, unknown>;
  return (
    typeof offer.name === 'string' &&
    typeof offer.price === 'number' &&
    Number.isFinite(offer.price) &&
    (offer.supplier === 'Supplier A' || offer.supplier === 'Supplier B') &&
    typeof offer.commissionPct === 'number' &&
    Number.isFinite(offer.commissionPct)
  );
}

export class RedisOfferCache implements OfferCache {
  constructor(
    private readonly redis: Redis,
    private readonly ttlSeconds: number,
  ) {}

  async replace(city: string, offers: readonly HotelOffer[]): Promise<void> {
    const key = this.key(city);
    const transaction = this.redis.multi();
    transaction.del(key);
    for (const offer of offers) {
      transaction.zadd(key, offer.price, serializeOffer(offer));
    }
    transaction.expire(key, this.ttlSeconds);
    const results = await transaction.exec();
    if (results === null) {
      throw new Error(`Failed to replace offers for ${normalizeCity(city)}`);
    }
  }

  async queryByPrice(city: string, range: PriceRange = {}): Promise<HotelOffer[]> {
    const min = range.minPrice ?? '-inf';
    const max = range.maxPrice ?? '+inf';
    const members = await this.redis.zrangebyscore(this.key(city), min, max);
    return members.map((member) => parseOffer(member));
  }

  async ping(): Promise<boolean> {
    try {
      const response = await this.redis.ping();
      return response === 'PONG';
    } catch {
      return false;
    }
  }

  async ttl(city: string): Promise<number> {
    return this.redis.ttl(this.key(city));
  }

  private key(city: string): string {
    return `hotels:${normalizeCity(city)}`;
  }
}
