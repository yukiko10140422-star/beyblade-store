import {arrivalAround} from './japan-business-days';
import {
  RETURNS,
  SHIP_TO_COUNTRIES,
  destinationName,
  freeStandardTo,
  transitDays,
} from './shipping';

/**
 * What the cart says about shipping, delivery and discounts (owner
 * 2026-12-26). Same file in the four Vault stores. Figures come from
 * ~/lib/shipping and the products themselves; nothing is stated for a country
 * or an item we have no figure for.
 */
export interface CartFactLine {
  tags?: readonly string[] | null;
  handlingDays?: number | null;
}

/** Tag of items with no standard option to the US and Canada (Game's used 3DS). */
const EXPRESS_ONLY_TAG = 'ship-express-only';
const EXPRESS_ONLY_TO = new Set(['US', 'CA']);

const hasTag = (l: CartFactLine, tag: string) =>
  (l.tags ?? []).some((t) => t.trim().toLowerCase() === tag);

export const isPreOrderLine = (l: CartFactLine) =>
  hasTag(l, 'pre-order') || hasTag(l, 'preorder');

const expressOnlyCart = (cc: string, lines: readonly CartFactLine[]) =>
  EXPRESS_ONLY_TO.has(cc) && lines.some((l) => hasTag(l, EXPRESS_ONLY_TAG));

const shortName = (cc: string) => (cc === 'US' ? 'the US' : destinationName(cc));

/** Shipping row: "Free" only where checkout is free at every weight. */
export function cartShipping(
  country: string | null | undefined,
  lines: readonly CartFactLine[],
  expressFromUsd: number | null,
): {label: string; value: string} {
  const cc = (country ?? '').toUpperCase();
  if (expressOnlyCart(cc, lines)) {
    return {
      label: `Shipping to ${shortName(cc)}`,
      value:
        expressFromUsd == null
          ? 'Express, calculated at checkout'
          : `Express, from US$${expressFromUsd}`,
    };
  }
  return freeStandardTo(cc)
    ? {
        label: `Shipping to ${shortName(cc)}`,
        value: 'Free (standard, tracked)',
      }
    : {label: 'Shipping', value: 'Calculated at checkout'};
}

/**
 * Delivery row by standard shipping. A date only when every item has a known
 * dispatch time and none is a pre-order; a pre-order gets the days after it
 * ships. null: no figure for this country or cart.
 */
export function cartDelivery(
  country: string | null | undefined,
  lines: readonly CartFactLine[],
  now: Date = new Date(),
): {label: string; value: string} | null {
  const cc = (country ?? '').toUpperCase();
  if (!lines.length || !SHIP_TO_COUNTRIES.has(cc)) return null;
  if (expressOnlyCart(cc, lines)) return null;
  const transit = transitDays(cc, 'epacket');
  if (transit == null) return null;
  if (lines.some(isPreOrderLine)) {
    return {
      label: 'Pre-order',
      value: `Ships after the Japanese release. After it ships: about ${transit} days to ${shortName(cc)} (estimate).`,
    };
  }
  const days = lines.map((l) => l.handlingDays ?? null);
  if (days.some((d) => d == null)) return null;
  const around = arrivalAround(Math.max(...(days as number[])), transit, now);
  return around ? {label: 'Estimated delivery', value: around} : null;
}

export const CART_RETURNS_LINE = `${RETURNS.windowDays}-day returns on unused new items`;

/** The checkout page carries the shared shop name, not this store's. */
export const CART_CHECKOUT_NOTE =
  'You’ll check out on Tokyo Vault, the shared checkout for our Spin, Card, Character and Game stores.';

interface Allocation {
  discountedAmount: {amount: string; currencyCode: string};
  title?: string | null;
  code?: string | null;
}

/** One row per discount, order-level and line-level added up, largest first. */
export function discountRows(
  cart: {
    discountAllocations?: readonly Allocation[] | null;
    lines?: {
      nodes?: ReadonlyArray<{discountAllocations?: readonly Allocation[] | null}>;
    } | null;
  } | null,
): Array<{name: string; amount: string; currencyCode: string}> {
  const all = [
    ...(cart?.discountAllocations ?? []),
    ...(cart?.lines?.nodes ?? []).flatMap((l) => l.discountAllocations ?? []),
  ];
  const cents = new Map<string, {cents: number; currencyCode: string}>();
  for (const a of all) {
    const name = (a.code ?? a.title ?? '').trim() || 'Discount';
    const n = Math.round(Number(a.discountedAmount.amount) * 100);
    if (!Number.isFinite(n) || n <= 0) continue;
    const was = cents.get(name)?.cents ?? 0;
    cents.set(name, {
      cents: was + n,
      currencyCode: a.discountedAmount.currencyCode,
    });
  }
  return [...cents]
    .sort((a, b) => b[1].cents - a[1].cents)
    .map(([name, v]) => ({
      name,
      amount: (v.cents / 100).toFixed(2),
      currencyCode: v.currencyCode,
    }));
}
