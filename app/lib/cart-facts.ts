import {arrivalAround} from './japan-business-days';
import {
  EXPRESS_UPGRADE,
  type MoneyLike,
  RETURNS,
  SHIP_TO_COUNTRIES,
  destinationName,
  expressUpgradeFor,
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
  /** Pre-orders: "Pre-orders ship …", from the product's own description. */
  ships?: string | null;
  /** Sold in a condition other than New (each store's getItemCondition). */
  used?: boolean;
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
  /** What the free Express discount looks at (same as ExpressUpgradeBar). */
  subtotal?: MoneyLike | null,
): {label: string; value: string} {
  const cc = (country ?? '').toUpperCase();
  if (expressOnlyCart(cc, lines)) {
    // One item without a standard option takes it from the whole cart, and the
    // free Express discount covers it (carts read 2026-12-26: 3DS x2, x3, x5
    // and 3DS + controller → EMS US$0 after the discount; one 3DS → US$25).
    if (
      expressUpgradeFor(cc) &&
      subtotal?.currencyCode === EXPRESS_UPGRADE.currency &&
      Number(subtotal.amount) >= EXPRESS_UPGRADE.subtotalThreshold
    ) {
      return {
        label: `Shipping to ${shortName(cc)}`,
        value: 'Free Express (Japan Post EMS)',
      };
    }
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
  const waiting = lines.filter(isPreOrderLine);
  if (waiting.length) {
    const ships = [...new Set(waiting.map((l) => l.ships ?? ''))];
    const when =
      ships.length > 1
        ? 'Pre-orders ship at different times. Each product page says when.'
        : ships[0] || 'Pre-orders ship after the item arrives at our shop.';
    return {
      label: 'Pre-order',
      value: `${when} After it ships: about ${transit} days to ${shortName(cc)} (estimate).`,
    };
  }
  const days = lines.map((l) => l.handlingDays ?? null);
  if (days.some((d) => d == null)) return null;
  const around = arrivalAround(Math.max(...(days as number[])), transit, now);
  return around ? {label: 'Estimated delivery', value: around} : null;
}

const NEW_RETURNS = `${RETURNS.windowDays}-day returns on unused new items`;
const USED_RETURNS = 'Items not sold as New (used, opened or graded) can’t be returned';

/** Returns row: the refund policy, for what is in this cart. */
export function cartReturns(lines: readonly CartFactLine[]): string {
  if (!lines.some((l) => l.used)) return NEW_RETURNS;
  return lines.every((l) => l.used)
    ? `${USED_RETURNS}.`
    : `${NEW_RETURNS}. ${USED_RETURNS}.`;
}

/** The checkout page carries the shared shop name, not this store's. */
export const CART_CHECKOUT_NOTE =
  'You’ll check out on Tokyo Vault, the shared checkout for our Spin, Card, Character and Game stores.';

interface Allocation {
  discountedAmount: {amount: string; currencyCode: string};
  title?: string | null;
  code?: string | null;
  /** LINE_ITEM or SHIPPING_LINE. */
  targetType?: string | null;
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
    // Shipping is not in the cart's sum.
    if (a.targetType === 'SHIPPING_LINE') continue;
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

/** Price of all lines before any discount, or null (missing or mixed currency). */
export function itemsTotal(
  lines: ReadonlyArray<{cost?: {subtotalAmount?: MoneyLike | null} | null}>,
): {amount: string; currencyCode: string} | null {
  let cents = 0;
  let currencyCode: string | null = null;
  for (const l of lines) {
    const m = l.cost?.subtotalAmount;
    const n = Number(m?.amount ?? NaN);
    if (!m?.currencyCode || !Number.isFinite(n)) return null;
    if (currencyCode && currencyCode !== m.currencyCode) return null;
    currencyCode = m.currencyCode;
    cents += Math.round(n * 100);
  }
  return currencyCode
    ? {amount: (cents / 100).toFixed(2), currencyCode}
    : null;
}

/** The line's price before its discounts, only when it is really higher. */
export function lineWas<T extends MoneyLike>(cost?: {
  subtotalAmount?: T | null;
  totalAmount?: MoneyLike | null;
} | null): T | undefined {
  const was = cost?.subtotalAmount;
  return was && Number(was.amount) > Number(cost?.totalAmount?.amount ?? NaN)
    ? was
    : undefined;
}

/**
 * Why a discount code took nothing off, from Shopify's own answer (cart
 * warnings, read 2026-12-26). Only what that answer says; for any other
 * answer a neutral sentence.
 */
export function codeProblem(
  code: string,
  warnings: ReadonlyArray<{code?: string | null; message?: string | null}> | null | undefined,
): string {
  const name = code.trim().toUpperCase();
  const list = warnings ?? [];
  // Several codes: the messages carry the code, except "not found".
  const w =
    list.find((x) => (x.message ?? '').toUpperCase().includes(name)) ??
    list.find((x) => x.code === 'DISCOUNT_NOT_FOUND');
  switch (w?.code) {
    case 'DISCOUNT_NOT_FOUND':
      return `We can’t find the code ${name}. Please check the spelling.`;
    case 'DISCOUNT_QUANTITY_NOT_IN_RANGE':
      return `${name} does not apply to the number of items in your cart.`;
    case 'DISCOUNT_PURCHASE_NOT_IN_RANGE':
      return `${name} does not apply to the total of your cart.`;
    case 'DISCOUNT_NO_ENTITLED_LINE_ITEMS':
      return `${name} does not apply to the items in your cart.`;
    case 'DISCOUNT_CURRENTLY_INACTIVE':
      return `${name} is not active right now.`;
    default:
      return `${name} does not take anything off this cart.`;
  }
}
