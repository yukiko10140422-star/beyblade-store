import {etaText, transitRange, type TransitRange} from './transit-window';
import type {cartService} from './cart-service';
import {
  type MoneyLike,
  RETURNS,
  SHIP_TO_COUNTRIES,
  destinationName,
  freeStandardTo,
  transitDays,
  expressRegionFor,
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
  _subtotal?: MoneyLike | null,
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

/** Both estimates use the slowest item's handling time. Never date a pre-order from today. */
export function deliveryRows(
  country: string | null | undefined,
  lines: readonly CartFactLine[],
  service: ReturnType<typeof cartService>,
  now: Date = new Date(),
): Array<{label: string; value: string}> {
  const cc = (country ?? '').toUpperCase();
  if (!lines.length || !SHIP_TO_COUNTRIES.has(cc) || service.dhlOnly) return [];
  const waiting = lines.filter(isPreOrderLine);
  const dated = !waiting.length && lines.every(l => l.handlingDays != null);
  const handling = dated ? Math.max(...lines.map(l => l.handlingDays ?? 0)) : null;
  const rows: Array<{label: string; value: string}> = [];
  if (waiting.length) {
    const ships = [...new Set(waiting.map(l => l.ships || ''))];
    rows.push({label: 'Pre-order', value: ships.length > 1
      ? 'See each product for its dispatch date.'
      : ships[0] || 'Transit starts when the item ships.'});
  }
  const air = transitRange(cc, false, transitDays(cc, 'epacket'));
  const ems = expressRegionFor(cc)?.carrier === 'ems' ? transitRange(cc, true, transitDays(cc, 'ems')) : null;
  const add = (label: string, range: TransitRange | null) => {
    const value = etaText(handling, range, now);
    if (value) rows.push({label, value});
  };
  if (service.heavy || service.expressOnly || service.meets) {
    add(service.meets ? 'Free EMS estimate' : 'EMS estimate', ems);
  } else {
    add('Standard estimate', air);
    add('EMS estimate', ems);
  }
  return rows;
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
