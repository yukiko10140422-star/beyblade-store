import {
  NO_STANDARD_COUNTRIES,
  SHIP_TO_COUNTRIES,
  SHIPPING_METHODS,
  destinationName,
  expressCarrierLabel,
  expressRegionFor,
  findMethod,
  shipsTo,
  handlingLabel,
  transitDays,
  type ShippingMethodId,
  type StandardLine,
} from './shipping';
import {arrivalAround} from './japan-business-days';

// Handling days skip weekends only (japan-business-days.ts; packing works
// through holidays and the year-end period, owner decision 2026-12-21).
// Re-exported for PurchaseInfo (Express rows).
export {arrivalAround};

export interface MethodEstimate {
  methodLabel: string;
  /** Japan Post standard days after dispatch, or null when not published. */
  transitDays: number | null;
  /** "around Dec 5" — needs handling days and transit days. */
  around: string | null;
}

export interface DeliveryEstimate {
  destination: string;
  /** ISO code the estimate was made for (upper case), or null. */
  countryCode: string | null;
  /** "Ships within 3 business days" — null when the product has no value. */
  handlingLabel: string | null;
  /** The item's own dispatch time (shipping.handling_days). */
  handlingDays: number | null;
  /** The product's own method (from `shipping.service`); null when unknown. */
  standard: MethodEstimate | null;
  /** EMS transit for the destination (used by paid Express rows). */
  emsTransitDays: number | null;
  /** false for destinations the shop does not ship to (only 20, 2026-11-25). */
  shipsHere: boolean;
  /**
   * Standard-shipping line for the buyer's known country (free / UK £140
   * minimum / paid up to 250 g / Iceland 2 kg), set by the product route.
   */
  standardLine?: StandardLine | null;
  /** US terms for a visitor whose country is not settled (usOrdersLineFor). */
  usLine?: string | null;
  /** Express at checkout for this destination; null when the country is unknown. */
  express: {carrierLabel: string; fromUsd: number | null; isDhl: boolean} | null;
}

/** Reads an integer metafield value; anything else is "no value". */
export function parseHandlingDays(
  value: string | null | undefined,
): number | null {
  if (!value || !/^\d+$/.test(value.trim())) return null;
  const n = Number(value.trim());
  return n >= 0 && n <= 60 ? n : null;
}

export function getDeliveryEstimate(
  country: string | undefined | null,
  handlingDays: number | null,
  serviceValue: string | null | undefined,
  now: Date = new Date(),
): DeliveryEstimate {
  // Unknown method: show nothing about method, transit or arrival (fail closed).
  // No standard method where Japan Post has suspended service (DHL only).
  const cc = (country ?? '').toUpperCase();
  const methodId: ShippingMethodId | undefined =
    NO_STANDARD_COUNTRIES.has(cc) || (cc !== '' && !SHIP_TO_COUNTRIES.has(cc))
    ? undefined
    : // `shipping.service` holds the eBay listing's service (SpeedPAK …),
      // which never names the store's own method. The store ships every
      // product by Japan Post ePacket as standard (shipping settings), so
      // that is the standard method unless the value names a Japan Post one.
      (findMethod(serviceValue)?.id ?? 'epacket');
  const transit = methodId ? transitDays(country, methodId) : null;
  const region = expressRegionFor(country);
  return {
    destination: destinationName(country),
    countryCode: country ? country.toUpperCase() : null,
    shipsHere: shipsTo(country),
    handlingLabel: handlingDays != null ? handlingLabel(handlingDays) : null,
    handlingDays,
    standard: methodId
      ? {
          methodLabel: SHIPPING_METHODS[methodId].label,
          transitDays: transit,
          around: arrivalAround(handlingDays, transit, now),
        }
      : null,
    emsTransitDays: region?.carrier === 'dhl' ? null : transitDays(country, 'ems'),
    express: region
      ? {
          carrierLabel: expressCarrierLabel(region.carrier),
          fromUsd: region.fromUsd,
          isDhl: region.carrier === 'dhl',
        }
      : null,
  };
}
