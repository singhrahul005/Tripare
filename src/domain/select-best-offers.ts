import { SUPPLIER_DISPLAY_NAME, type HotelOffer, type SupplierHotel } from './hotel';
import { normalizeCity, normalizeHotelName } from './normalize';

function isUsable(offer: SupplierHotel, city: string): boolean {
  return (
    normalizeCity(offer.city) === city &&
    normalizeHotelName(offer.name).length > 0 &&
    Number.isFinite(offer.price) &&
    Number.isFinite(offer.commissionPct)
  );
}

/** Negative when `candidate` is the better offer. */
function compareOffers(candidate: SupplierHotel, incumbent: SupplierHotel): number {
  if (candidate.price !== incumbent.price) {
    return candidate.price - incumbent.price;
  }
  if (candidate.commissionPct !== incumbent.commissionPct) {
    return candidate.commissionPct - incumbent.commissionPct;
  }
  return candidate.supplier < incumbent.supplier
    ? -1
    : candidate.supplier > incumbent.supplier
      ? 1
      : 0;
}

function compareNames(left: string, right: string): number {
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

export function selectBestOffers(
  offersA: readonly SupplierHotel[],
  offersB: readonly SupplierHotel[],
  city: string,
): HotelOffer[] {
  const normalizedCity = normalizeCity(city);
  const bestByName = new Map<string, SupplierHotel>();

  for (const offer of [...offersA, ...offersB]) {
    if (!isUsable(offer, normalizedCity)) {
      continue;
    }

    const key = normalizeHotelName(offer.name);
    const current = bestByName.get(key);
    if (!current || compareOffers(offer, current) < 0) {
      bestByName.set(key, offer);
    }
  }

  const selected: HotelOffer[] = [];
  for (const offer of bestByName.values()) {
    selected.push({
      name: offer.name.trim(),
      price: offer.price,
      supplier: SUPPLIER_DISPLAY_NAME[offer.supplier],
      commissionPct: offer.commissionPct,
    });
  }

  selected.sort((left, right) => compareNames(left.name, right.name) || left.price - right.price);
  return selected;
}
