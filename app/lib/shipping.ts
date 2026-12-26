/**
 * Shipping & returns facts shown to shoppers. Every number here has a
 * source; nothing else on the site may state shipping figures.
 *
 * Carrier (owner, 2026-11-17): Japan Post only.
 *   Standard = Japan Post International Airpacket (tracked) / Express = Japan Post EMS (tracked)
 *   (shown as "ePacket" until 2026-12-08; the internal id stays `epacket`).
 *
 * Dispatch time (owner, 2026-11-17: "same speed as eBay"): per product,
 * from the product metafield `shipping.handling_days` (the handling time of
 * the product's eBay listing). No value → no dispatch line at all.
 * Owner decision 2026-11-26 (ops journal #1265): at most 10 business days
 * on the sites (975 products capped to 10; the import tool caps new ones).
 *
 * Transit days: Japan Post "お届け日数表" (standard delivery days) for mail
 * posted in 南関東 (Kanagawa, where the shop ships from), read 2026-11-17,
 * re-read 2026-11-25 (same numbers for the countries kept):
 *   EMS:      https://www.post.japanpost.jp/send/oversea/date/ems/minamikanto.html
 *   Airmail:  https://www.post.japanpost.jp/send/oversea/date/normal/minamikanto.html
 * The standard method's estimate uses the airmail (通常郵便物・航空便)
 * column (as it did for ePacket before 2026-12-08). Japan Post gives one "standard" number of
 * days per destination; rows marked "詳細" (city-dependent) are left out,
 * so those destinations get no estimate.
 *
 * Returns: the store's published refund policy (shared Shopify store),
 * read 2026-11-17.
 *
 * Owner decisions, 2026-11-17 evening (docs/HANDOFF-2026-11-17.md §8b):
 *   - Duties: superseded 2026-12-08 — see DUTIES below (included for the
 *     US only).
 *   - Priority-handling orders ship within 5 business days.
 *   - Free Express upgrade: US$150+ (automatic discounts; owner 2026-12-09
 *     changed "3 or more items" to US$150+ because three low-priced items
 *     could ship by EMS at a loss; the US$300+ discount stays and is covered).
 *     First set ACTIVE in Admin 2026-11-17. The discount only applies to a shipping
 *     rate of US$55 or less; it does not take US$55 off a dearer rate.
 *     Since 2026-12-09 (owner, loss-proof shipping, ops journal #2521) it
 *     applies only to EXPRESS_FREE_COUNTRIES (the discounts' destinations).
 *
 * Checkout facts re-read 2026-12-09 after the loss-proof change (Admin
 * read-back: nexsus data/shopify/loss-proof-apply-20261209/
 * backup-markets-discounts-after.json; carts: tokyo-vaults
 * scripts/check-country-shipping.mjs against
 * scripts/data/checkout-shipping-expected.json):
 *   - Canada, Malaysia, Thailand: standard is paid up to 250 g, free from
 *     250 g to 2 kg, Japan Post EMS (paid) over 2 kg (STANDARD_RATES_USD).
 *   - United Kingdom: shipping options appear only when the order total
 *     after discounts is £140 or more; then standard is free, Express £34,
 *     Express + priority handling £49.
 *   - Iceland (DHL market): rates only up to 2 kg.
 *
 * Shipping prices (owner, 2026-11-17 night: "調べて調整して"): set per
 * Shopify market from Japan Post's official rate tables, by destination and
 * cart weight. Table and method: tokyo-card-vault
 * docs/japanpost-rates-2026-11.md §6; DHL rows from Ship&co quotes
 * (docs/data/shipandco-quotes-2026-11-17.json). The site only states the
 * lowest Express price per destination ("from"); checkout shows the exact
 * price. Express + priority handling = Express + US$20.
 * Where Japan Post EMS is not available (owner decision 2026-11-17),
 * Express is DHL Express Worldwide, priced at the Ship&co quote x 1.2 +
 * US$6 (box sizes are assumed, so volumetric weight may be higher).
 *   - Contact: info@xon-corp.com (site.ts CONTACT_EMAIL).
 *
 * Still NOT stated: free standard shipping, insurance, FedEx.
 */

export type ShippingMethodId = 'epacket' | 'ems';

export interface ShippingMethod {
  id: ShippingMethodId;
  /** Shown to shoppers. */
  label: string;
  /** Matches the free-text value of `shipping.service` (case-insensitive). */
  match: RegExp;
}

export const SHIPPING_METHODS: Record<ShippingMethodId, ShippingMethod> = {
  epacket: {
    id: 'epacket',
    label: 'Japan Post International Airpacket (tracked)',
    // Registered ePacket ended 2025-12-31 (renamed on the site 2026-12-08).
    // Old `shipping.service` values (ePacket / EPL) still map here.
    match: /air\s*-?packet|e-?packet|eパケット|(?:^|[^a-z])epl(?:[^a-z]|$)/i,
  },
  ems: {
    id: 'ems',
    label: 'Japan Post EMS (tracked)',
    match: /(?:^|[^a-z])ems(?:[^a-z]|$)|speed\s*post/i,
  },
};

export function findMethod(
  value: string | null | undefined,
): ShippingMethod | undefined {
  if (!value) return undefined;
  return Object.values(SHIPPING_METHODS).find((m) => m.match.test(value));
}

/**
 * Japan Post standard delivery days from 南関東, by destination
 * (ISO country code → [EMS, airmail]). null = not published as a single
 * number (city-dependent) or not listed.
 *
 * Owner decision 2026-11-26: Norway (NO) and Macau (MO) removed until
 * delivery, taxpayer-ID and duty handling are confirmed (journal #1179;
 * markets backup tokyo-card-vault docs/data/markets-before-no-mo-20261126.json),
 * so the shop ships to 18 countries and territories.
 * Owner decision 2026-11-25: the shop ships to these 20 countries and
 * territories only (Shopify markets trimmed the same day; AE added and MD
 * (Moldova) removed later the same day, owner approvals). The rest were
 * dropped for tax-ID requirements at customs, Japan Post suspensions /
 * requests to refrain, or unverified risk — table: tokyo-card-vault
 * docs/data/duty-taxid-20261125/duty-taxid-by-country.md.
 * NO, IS, LI, AD, MC, SM and MO are not on Japan Post's 南関東 tables
 * (2026-11-25), so they have no estimate (not copied from a neighbour).
 */
export const JAPAN_POST_DAYS: Readonly<
  Record<string, {name: string; ems: number | null; air: number | null}>
> = {
  US: {name: 'the United States', ems: null, air: 18},
  CA: {name: 'Canada', ems: 6, air: 13},
  GB: {name: 'the United Kingdom', ems: 5, air: 12},
  CH: {name: 'Switzerland', ems: 7, air: 14},
  NO: {name: 'Norway', ems: null, air: null},
  IS: {name: 'Iceland', ems: null, air: null},
  LI: {name: 'Liechtenstein', ems: null, air: null},
  AD: {name: 'Andorra', ems: null, air: null},
  MC: {name: 'Monaco', ems: null, air: null},
  SM: {name: 'San Marino', ems: null, air: null},
  AU: {name: 'Australia', ems: null, air: 14},
  NZ: {name: 'New Zealand', ems: 9, air: 16},
  HK: {name: 'Hong Kong', ems: null, air: 10},
  MO: {name: 'Macau', ems: null, air: null},
  KR: {name: 'South Korea', ems: null, air: 10},
  TW: {name: 'Taiwan', ems: 2, air: 9},
  SG: {name: 'Singapore', ems: 2, air: 9},
  MY: {name: 'Malaysia', ems: 4, air: 11},
  TH: {name: 'Thailand', ems: 3, air: 10},
  AE: {name: 'the United Arab Emirates', ems: 9, air: 16},
};

/** Standard transit days for a destination and method, or null. */
export function transitDays(
  country: string | null | undefined,
  method: ShippingMethodId,
): number | null {
  const row = JAPAN_POST_DAYS[(country ?? '').toUpperCase()];
  if (!row) return null;
  return method === 'ems' ? row.ems : row.air;
}

export function destinationName(country: string | null | undefined): string {
  return JAPAN_POST_DAYS[(country ?? '').toUpperCase()]?.name ?? 'your country';
}

export function handlingLabel(days: number): string {
  if (days === 0) return 'Ships the same business day';
  return days === 1
    ? 'Ships within 1 business day'
    : `Ships within ${days} business days`;
}

/**
 * US orders below this amount have the import duty included; from exactly this
 * amount on, the buyer pays it to the carrier (owner 2026-12-26; when it is
 * collected is not stated). USD, the order after
 * discounts, shipping not counted. The one place the figure is written: every
 * sentence below is built from it.
 */
export const US_DUTY_LIMIT_USD = 2500;
const US_LIMIT_TEXT = `$${US_DUTY_LIMIT_USD.toLocaleString('en-US')}`;

/** The rule in full, for pages that are not about one order. */
export const US_DUTY_RULE = `Duties included on US orders under ${US_LIMIT_TEXT}. On orders of ${US_LIMIT_TEXT} or more, the buyer pays the import duty to the carrier.`;
/** Short forms: the announcement bar, and the end of a sentence. */
export const US_DUTY_BAR = `Duties included under ${US_LIMIT_TEXT}`;
export const US_DUTY_SHORT = `import duties included on orders under ${US_LIMIT_TEXT}`;

/**
 * Import duties and taxes by destination (owner decisions 2026-12-08;
 * wording: nexsus data/shopify/shipping-duties-policy-draft-1208.md,
 * figures read 2026-12-08 from primary sources, nexsus
 * data/shopify/duties-research-20261208.md / ops journal #2500).
 *   - US: "Duties included, no extra charges on delivery" for an item or a
 *     cart under US_DUTY_LIMIT_USD; DUTIES.usOver from that amount on.
 *   - GB: minimum order £140 (UK VAT rules for orders of £135 or less);
 *     import VAT 20% + the carrier's fee paid by the recipient; 0% duty
 *     for goods made in Japan (UK–Japan agreement). The £140 minimum is
 *     enforced in Shopify's shipping settings, not here (display only).
 *   - LOW_TAX_THRESHOLDS: usually no import tax on delivery up to the
 *     amount stated (owner: keep selling there).
 *   - Everyone else: duties, taxes and carrier fees paid by the recipient.
 * Re-check the thresholds once a year (next: 2027-06).
 */
export const DUTIES = {
  /** United States only. */
  us: 'Duties included, no extra charges on delivery',
  usOver: `Import duty is paid by you to the carrier on orders of ${US_LIMIT_TEXT} or more`,
  /** Guam, USVI, American Samoa, CNMI, FSM, Marshall Is., Palau: own customs (owner 2026-12-21). */
  usTerritory: 'Local import taxes or fees may be charged on delivery and are paid by the recipient.',
  uk: 'UK orders: minimum £140 (UK VAT rules). Import VAT (20%) and the carrier’s handling fee are paid by the recipient on delivery. Goods made in Japan qualify for 0% customs duty under the UK–Japan trade agreement.',
  recipient:
    'Import duties, taxes and carrier fees are not included in our prices and are paid by the recipient on delivery.',
  aboveThreshold:
    'Above that amount, import duties and taxes are paid by the recipient.',
  /** For pages that don't know the buyer's country. */
  lineAll:
    `${US_DUTY_RULE} For other countries, import duties and taxes depend on the destination (see Shipping).`,
  refused:
    'If a parcel is refused or returned because duties or taxes were not paid, the return shipping cost is deducted from the refund.',
} as const;

/** Draft 2026-12-08, "Countries we do not ship to". */
export const DUTIES_DO_NOT_SHIP: readonly string[] = [
  'Bolivia, Kuwait, Ghana, Botswana, Namibia, Egypt.',
  'Turkey, Nigeria.',
  'Cuba, Iran, North Korea, Syria, Russia, Belarus.',
];

/**
 * Draft 2026-12-08, "Wholesale orders (10+ pieces)". Code TSVWHOLESALE5
 * read back from Admin 2026-12-08: ACTIVE, 5% off, minimum 10 items.
 */
export const WHOLESALE_CODE = 'TSVWHOLESALE5';
export const WHOLESALE_LINES: readonly string[] = [
  `Use code ${WHOLESALE_CODE} for 5% off orders of 10 or more pieces. With this code, import duties and taxes are not included and are paid by the buyer.`,
  `US orders without the code follow the usual rule, even for 10 or more pieces: duties included under ${US_LIMIT_TEXT}, paid by the buyer to the carrier at ${US_LIMIT_TEXT} or more.`,
];
/** In the cart, while the code is taken off this cart. */
export const WHOLESALE_CART_DUTY = `With code ${WHOLESALE_CODE}, import duties are not included and are paid by the buyer.`;

/**
 * UK minimum order (GBP) — display only; enforced in Shopify shipping: the
 * UK market's rates exist only for an order total (after discounts) of
 * £140 or more, so below that checkout shows no shipping options.
 */
export const UK_MIN_ORDER_GBP = 140;
export const UK_CART_NOTICE =
  'UK orders start at £140 (order total after discounts). Below £140, checkout shows no shipping options.';

const CH_LI_LINE =
  'Switzerland & Liechtenstein: import tax under CHF 5 is not collected (about CHF 62 of goods).';

/**
 * Destinations where there is usually no import tax on delivery up to the
 * amount shown (draft 2026-12-08, "Usually no import tax on delivery…").
 */
export const LOW_TAX_THRESHOLDS: Readonly<Record<string, string>> = {
  HK: 'Hong Kong: no import duties or tax.',
  SG: 'Singapore: usually no import tax on delivery for orders up to S$400.',
  AU: 'Australia: usually no import tax on delivery for orders up to A$1,000.',
  NZ: 'New Zealand: usually no import tax on delivery for orders up to NZ$1,000.',
  CH: CH_LI_LINE,
  LI: CH_LI_LINE,
  KR: 'South Korea: usually no import tax on delivery for orders up to US$150. A Personal Customs Clearance Code (PCCC) is required.',
  TW: 'Taiwan: usually no import tax on delivery for orders up to NT$2,000.',
};

/**
 * Extra notes for some "recipient pays" countries (same draft). Only places
 * the shop ships to: Brazil, Argentina and Mexico removed 2026-12-26 (owner).
 */
export const RECIPIENT_PAYS_NOTES: Readonly<Record<string, string>> = {
  CA: 'Canada: orders over CA$20 are taxed, and Canada Post charges a CA$9.95 handling fee.',
  TH: 'Thailand: VAT and duties apply to all imports from 1 baht.',
};

/**
 * Owner decision 2026-11-25 (UAE added to the destinations): the buyer pays
 * duties and VAT, and the address needs a UAE mobile number (Japan Post
 * asks for a mobile number and e-mail). Since 2026-12-08 every country
 * other than the US, GB and LOW_TAX_THRESHOLDS is "recipient pays"; the
 * UAE keeps this line for the phone number.
 */
export const UAE_NOTE =
  'United Arab Emirates: import duties and VAT are not included and are paid by the buyer. Please add a UAE mobile phone number to your address.';

/**
 * True only for the US (the one destination with duties included, on orders
 * under US_DUTY_LIMIT_USD).
 */
export function dutiesIncludedFor(country: string | null | undefined): boolean {
  return (country ?? '').toUpperCase() === 'US';
}

/**
 * The duty sentences for a known buyer country; null when the country is
 * unknown (then nothing country-specific may be claimed).
 */
/** US territories and freely associated states with their own customs. */
export const US_OWN_CUSTOMS: ReadonlySet<string> = new Set(['GU', 'VI', 'AS', 'MP', 'FM', 'MH', 'PW']);

export function dutiesLinesFor(
  country: string | null | undefined,
  /** Price of the item, or the cart after discounts. */
  order?: MoneyLike | null,
): string[] | null {
  const cc = (country ?? '').toUpperCase();
  if (!cc) return null;
  // Puerto Rico is inside US customs (same as the US). The 7 below have their own customs (owner 2026-12-21).
  if (cc === 'US' || cc === 'PR') return [usDutyLine(order)];
  if (US_OWN_CUSTOMS.has(cc)) return [DUTIES.usTerritory];
  if (cc === 'GB') return [DUTIES.uk];
  const low = LOW_TAX_THRESHOLDS[cc];
  if (low) return cc === 'HK' ? [low] : [low, DUTIES.aboveThreshold];
  if (cc === 'AE') return [UAE_NOTE];
  const note = RECIPIENT_PAYS_NOTES[cc];
  return note ? [DUTIES.recipient, note] : [DUTIES.recipient];
}

/**
 * The US line for an amount. Only a USD amount is compared with the limit;
 * without one the rule itself is stated, never a guess.
 */
export function usDutyLine(order: MoneyLike | null | undefined): string {
  const amount = Number(order?.amount ?? NaN);
  if (order?.currencyCode !== 'USD' || !Number.isFinite(amount)) {
    return US_DUTY_RULE;
  }
  return amount >= US_DUTY_LIMIT_USD ? DUTIES.usOver : DUTIES.us;
}

const LOW_TAX_LINES = [...new Set(Object.values(LOW_TAX_THRESHOLDS))];

/**
 * Country-neutral answer (FAQ and its FAQPage JSON-LD): every rule above,
 * built from the same constants.
 */
export const DUTIES_SUMMARY = [
  `United States: ${US_DUTY_RULE}`,
  `Puerto Rico: same as the United States. Guam, the U.S. Virgin Islands, American Samoa, the Northern Mariana Islands, Micronesia, the Marshall Islands and Palau: ${DUTIES.usTerritory}`,
  DUTIES.uk,
  `Usually no import tax on delivery up to these amounts: ${LOW_TAX_LINES.join(' ')} ${DUTIES.aboveThreshold}`,
  `All other countries: import duties, taxes and carrier fees are not included in our prices and are paid by the recipient on delivery.`,
  UAE_NOTE,
  DUTIES.refused,
].join(' ');

/** One-line form of dutiesLinesFor, or DUTIES.lineAll when unknown. */
export function dutiesLineFor(
  country: string | null | undefined,
  order?: MoneyLike | null,
): string {
  return dutiesLinesFor(country, order)?.join(' ') ?? DUTIES.lineAll;
}

export interface MoneyLike {
  amount?: string | null;
  currencyCode?: string | null;
}

export interface CartCostLike {
  subtotalAmount?: MoneyLike | null;
  totalAmount?: MoneyLike | null;
  totalTaxAmount?: MoneyLike | null;
  totalDutyAmount?: MoneyLike | null;
}

/**
 * The order total after discount codes, as checkout compares it with the UK
 * £140 minimum: the cart total minus tax and duty (shipping is not in the
 * cart total until a rate is chosen at checkout). Storefront carts read
 * 2026-12-09: GB, code teamspincity (10%) → total = subtotal − discount,
 * tax 0. Falls back to the subtotal when the total is missing.
 */
export function orderTotalAfterDiscounts(
  cost: CartCostLike | null | undefined,
): MoneyLike | null {
  const total = Number(cost?.totalAmount?.amount);
  if (cost?.totalAmount?.currencyCode && Number.isFinite(total)) {
    const tax = Number(cost.totalTaxAmount?.amount ?? 0) || 0;
    const duty = Number(cost.totalDutyAmount?.amount ?? 0) || 0;
    return {
      amount: String(Math.max(0, total - tax - duty)),
      currencyCode: cost.totalAmount.currencyCode,
    };
  }
  return cost?.subtotalAmount ?? null;
}

/**
 * The UK minimum-order notice for this cart, or null (display only; the
 * minimum itself is enforced by the UK market's shipping rates).
 */
export function ukCartNotice(
  country: string | null | undefined,
  cost: CartCostLike | null | undefined,
): string | null {
  if ((country ?? '').toUpperCase() !== 'GB') return null;
  const after = orderTotalAfterDiscounts(cost);
  const amount = Number(after?.amount);
  // Only a GBP total can be compared with £140; otherwise state the rule.
  if (after?.currencyCode !== 'GBP' || !Number.isFinite(amount)) {
    return UK_CART_NOTICE;
  }
  if (amount >= UK_MIN_ORDER_GBP) return null;
  const left = (UK_MIN_ORDER_GBP - amount).toFixed(2);
  return `UK orders start at £${UK_MIN_ORDER_GBP} (order total after discounts). Your order is £${amount.toFixed(2)}. Add £${left} more to see shipping options at checkout.`;
}

/**
 * Right above the checkout button when this cart's US import duty is the
 * buyer's (US_DUTY_LIMIT_USD), so nobody reaches checkout without seeing it.
 * null for every other cart.
 */
export function usDutyCartNotice(
  country: string | null | undefined,
  cost: CartCostLike | null | undefined,
  codes?: readonly CartCode[] | null,
): string | null {
  if (wholesaleDuty(country, codes)) return WHOLESALE_CART_DUTY;
  const [line] = dutiesLinesFor(country, orderTotalAfterDiscounts(cost)) ?? [];
  return line === DUTIES.usOver ? DUTIES.usOver : null;
}

export interface CartCode {
  code: string;
  applicable: boolean;
}

/**
 * True when the wholesale code really takes money off this cart and the buyer
 * is in the US or not known: then duties are not in the price at any amount.
 * Other countries keep their own line (duties are never in their price).
 */
export function wholesaleDuty(
  country: string | null | undefined,
  codes: readonly CartCode[] | null | undefined,
): boolean {
  const cc = (country ?? '').toUpperCase();
  return (
    (!cc || cc === 'US' || cc === 'PR') &&
    (codes ?? []).some(
      (c) => c.applicable && c.code.trim().toUpperCase() === WHOLESALE_CODE,
    )
  );
}

/** The cart's "Duties" row. */
export function cartDutiesLine(
  country: string | null | undefined,
  cost: CartCostLike | null | undefined,
  codes: readonly CartCode[] | null | undefined,
): string {
  return wholesaleDuty(country, codes)
    ? WHOLESALE_CART_DUTY
    : dutiesLineFor(country, orderTotalAfterDiscounts(cost));
}

/** Show the UK minimum-order notice for this cart? (display only) */
export function showUkCartNotice(
  country: string | null | undefined,
  cost: CartCostLike | null | undefined,
): boolean {
  return ukCartNotice(country, cost) != null;
}

/**
 * Paid faster options. `handling`: 'item' = the item's own dispatch time
 * (shipping.handling_days); a number = ship within that many business days
 * at most. `extraUsd` is added to the Express price.
 */
export interface ExpressOption {
  label: string;
  extraUsd: number;
  handling: 'item' | number;
}
export const EXPRESS_OPTIONS: readonly ExpressOption[] = [
  {label: 'Express', extraUsd: 0, handling: 'item'},
  {label: 'Express + priority handling', extraUsd: 20, handling: 5},
];

export const DHL_EXPRESS_LABEL = 'DHL Express Worldwide (tracked)';

export interface ExpressRegion {
  region: string;
  carrier: 'ems' | 'dhl';
  /**
   * Lowest Express price (USD) at checkout for this destination, over all
   * weights (not always the lightest parcel). null when the market charges
   * a flat price in its own currency (see `local`).
   */
  fromUsd: number | null;
  /** Flat Express prices in the market's currency (United Kingdom). */
  local?: {express: string; priority: string};
  countries: readonly string[];
}

/**
 * Live checkout Express prices by Shopify market, read back from Admin
 * 2026-12-09 (lowest price over the weight tiers; nexsus
 * data/shopify/loss-proof-apply-20261209/backup-markets-discounts-after.json).
 * Keep in sync with the store: re-read after any change to the markets'
 * shipping. The order here is the order of WHERE_WE_SHIP_LINE.
 */
export const EXPRESS_REGIONS: readonly ExpressRegion[] = [
  {region: 'United States', carrier: 'ems', fromUsd: 25, countries: ['US']},
  {region: 'Canada', carrier: 'ems', fromUsd: 25, countries: ['CA']},
  // UK market (2026-12-09): flat £34 / £49, only for orders of £140+.
  {
    region: 'United Kingdom (orders of £140+)',
    carrier: 'ems',
    fromUsd: null,
    local: {express: '£34', priority: '£49'},
    countries: ['GB'],
  },
  {region: 'Switzerland', carrier: 'ems', fromUsd: 13, countries: ['CH']},
  {
    region: 'Hong Kong, South Korea, Taiwan, Singapore',
    carrier: 'ems',
    fromUsd: 7,
    countries: ['HK', 'KR', 'TW', 'SG'],
  },
  {
    region: 'Malaysia, Thailand',
    carrier: 'ems',
    fromUsd: 14,
    countries: ['MY', 'TH'],
  },
  {
    region: 'Australia and New Zealand',
    carrier: 'ems',
    fromUsd: 13,
    countries: ['AU', 'NZ'],
  },
  {
    region: 'Andorra, Liechtenstein, Monaco, San Marino',
    carrier: 'ems',
    fromUsd: 27,
    countries: ['AD', 'LI', 'MC', 'SM'],
  },
  // DHL market (owner 2026-11-17: Ship&co quote x 1.2 + US$6).
  {
    region: 'United Arab Emirates',
    carrier: 'ems',
    fromUsd: 30,
    countries: ['AE'],
  },
  {region: 'Iceland', carrier: 'dhl', fromUsd: 55, countries: ['IS']},
];

/**
 * Every destination the shop ships to (owner decision 2026-11-25: these 20
 * only). Anything else — the EU included — gets no delivery at checkout.
 */
export const SHIP_TO_COUNTRIES: ReadonlySet<string> = new Set(
  EXPRESS_REGIONS.flatMap((r) => r.countries),
);

/** True when the shop ships to the country (unknown country → true). */
export function shipsTo(country: string | null | undefined): boolean {
  const cc = (country ?? '').toUpperCase();
  return !cc || SHIP_TO_COUNTRIES.has(cc);
}

/**
 * Owner decision 2026-11-17: no shipping to the 27 EU member states (removed
 * from every Shopify market, so checkout offers no delivery there).
 */
export const EU_COUNTRIES: ReadonlySet<string> = new Set([
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IE',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
]);
const SHIP_TO_NAMES = [...SHIP_TO_COUNTRIES].map(
  (cc) => JAPAN_POST_DAYS[cc]?.name ?? cc,
);
/** "We ship to 18 countries and territories: …" (from SHIP_TO_COUNTRIES). */
export const WHERE_WE_SHIP_LINE = `We ship to ${SHIP_TO_NAMES.length} countries and territories: ${SHIP_TO_NAMES.slice(0, -1).join(', ')} and ${SHIP_TO_NAMES[SHIP_TO_NAMES.length - 1]}. We do not ship to other countries, including the European Union.`;

/**
 * Japan Post has suspended small packets to these countries (差出可否早見表,
 * 2026-10-23), so checkout offers DHL Express only — no standard method.
 */
export const NO_STANDARD_COUNTRIES: ReadonlySet<string> = new Set<string>([]);

/** Lowest Express price anywhere (for pages that don't know the country). */
export const EXPRESS_FROM_MIN_USD = Math.min(
  ...EXPRESS_REGIONS.flatMap((r) => (r.fromUsd == null ? [] : [r.fromUsd])),
);

/** "from US$13" / "£34" for a region's Express (or priority) price. */
export function regionExpressText(
  r: ExpressRegion,
  o: ExpressOption = EXPRESS_OPTIONS[0],
): string {
  if (r.local) return o.extraUsd ? r.local.priority : r.local.express;
  return `from US$${(r.fromUsd ?? EXPRESS_FROM_MIN_USD) + o.extraUsd}`;
}

/** UK Express prices in one line (for country-neutral pages). */
export const UK_EXPRESS_LINE = (() => {
  const uk = EXPRESS_REGIONS.find((r) => r.countries.includes('GB'));
  return uk?.local
    ? `United Kingdom (orders of £${UK_MIN_ORDER_GBP}+): Express ${uk.local.express}, Express + priority handling ${uk.local.priority}.`
    : '';
})();

export function expressRegionFor(
  country: string | null | undefined,
): ExpressRegion | undefined {
  const cc = (country ?? '').toUpperCase();
  return EXPRESS_REGIONS.find((r) => r.countries.includes(cc));
}

export function expressCarrierLabel(carrier: 'ems' | 'dhl'): string {
  return carrier === 'dhl' ? DHL_EXPRESS_LABEL : SHIPPING_METHODS.ems.label;
}

/** "from US$45" (or "£49") for an option and destination (or the store-wide lowest). */
export function expressFromText(
  o: ExpressOption,
  country?: string | null,
): string {
  const r = expressRegionFor(country);
  if (r) return regionExpressText(r, o);
  return `from US$${EXPRESS_FROM_MIN_USD + o.extraUsd}`;
}

export const PRICE_AT_CHECKOUT =
  'Prices depend on your destination and the weight of your parcel; the exact price is shown at checkout, before you pay.';

/** Business days to dispatch for an option, given the item's own days. */
export function optionHandlingDays(
  o: ExpressOption,
  itemDays: number | null,
): number | null {
  if (o.handling === 'item') return itemDays;
  return itemDays == null ? o.handling : Math.min(itemDays, o.handling);
}

/** Free Express upgrade discount (store-wide, kept by the owner). */
export const EXPRESS_PROMO_LIVE = true;
export const EXPRESS_UPGRADE = {
  /** Order subtotal in USD (owner 2026-12-09: was US$300+ or 3+ items). */
  subtotalThreshold: 150,
  /**
   * 2026-12-23 (owner): the discounts free Japan Post EMS only. Their caps
   * are the EMS rate of each region (US $35, AU/NZ/CH $27, HK/KR/SG/TW $18,
   * LI $36 = up to 1 kg), so Express + priority handling and DHL are paid.
   */
  currency: 'USD',
} as const;

/**
 * Destinations of the two Free Express upgrade discounts (Admin read-back
 * 2026-12-09: destinationSelection = these countries, rest of world no).
 * Anywhere else the upgrade is not offered — the site must not promise it.
 */
export const EXPRESS_FREE_COUNTRIES: ReadonlySet<string> = new Set([
  'US',
  'AU',
  'NZ',
  'HK',
  'SG',
  'KR',
  'TW',
  'CH',
  'LI',
]);

/** True only for a known country where the Free Express upgrade applies. */
export function expressUpgradeFor(country: string | null | undefined): boolean {
  return EXPRESS_FREE_COUNTRIES.has((country ?? '').toUpperCase());
}

const EXPRESS_FREE_NAMES = [...EXPRESS_FREE_COUNTRIES].map(
  (cc) => JAPAN_POST_DAYS[cc]?.name ?? cc,
);

/** Where the upgrade applies, in words ("the United States, … and Liechtenstein"). */
export const EXPRESS_FREE_WHERE = `${EXPRESS_FREE_NAMES.slice(0, -1).join(', ')} and ${EXPRESS_FREE_NAMES[EXPRESS_FREE_NAMES.length - 1]}`;

/** What the free upgrade covers (EMS only), shared by the lines below. */
export const EXPRESS_FREE_SCOPE =
  'Japan Post EMS only; priority handling and DHL are not included';

/** For a buyer whose country qualifies (product page, banner, cart). */
export const EXPRESS_UPGRADE_LINE = `Free Express shipping on orders of US$${EXPRESS_UPGRADE.subtotalThreshold}+ (${EXPRESS_FREE_SCOPE}).`;

/** For pages that don't know the country (FAQ, Shipping): names the countries. */
export const EXPRESS_UPGRADE_LINE_ALL = `Free Express shipping on orders of US$${EXPRESS_UPGRADE.subtotalThreshold}+ (${EXPRESS_FREE_SCOPE}), for orders to ${EXPRESS_FREE_WHERE} only (Liechtenstein: parcels up to 1 kg).`;

/**
 * The Shopify policies (/policies/*) are store-wide. The shared wording for
 * all three stores (tokyo-card-vault docs/policy-final-2026-11-17.md) was
 * applied 2026-11-17 (owner OK) to refund, shipping, terms and contact.
 */
export const LINK_STORE_POLICIES = true;

/**
 * Privacy policy: the owner decided (2026-11-17 late) to KEEP Shopify's
 * automatic management. The page shows the store's privacyPolicy exactly as
 * Shopify generates it (the replacement text in docs/policy-final is NOT
 * used). Linked from the footer.
 */
export const PRIVACY_POLICY_READY = true;

/**
 * RETURNS are the store's actual refund rules (one Shopify store, one refund
 * policy, applied at checkout to all Vault sites). Owner decision
 * 2026-11-26 (revised the same evening): items sold as New can be returned
 * within 14 days if unused and in the condition they arrived in, including
 * items sold without a box; return shipping paid by the buyer; damage on
 * arrival reported within 48 hours with photos; items sold in a condition
 * other than New are not returnable. The same
 * wording is in the Shopify refund policy (/policies/refund-policy,
 * rewritten 2026-11-26) and on /returns — change all three together.
 */
export const RETURNS = {
  windowDays: 14,
  summary:
    'Items sold as New can be returned within 14 days of delivery if they are unused and in the condition they arrived in (including items sold without a box). Return shipping is paid by the buyer. Items sold in any other condition (for example Used or Pre-owned) cannot be returned.',
  damaged:
    'Arrived damaged? Contact us within 48 hours of delivery with photos.',
  policyPath: '/policies/refund-policy',
} as const;

export const SHIPPING_POLICY_PATH = '/policies/shipping-policy';

/**
 * Countries where standard shipping is FREE at checkout at every weight
 * (Airpacket up to 2 kg, Japan Post EMS over 2 kg, both free). Owner
 * decision 2026-11-18: say "Free tracked shipping to <country>" only for
 * these countries, and only when the buyer's country is known.
 * SOURCE: the store's market shipping rates as quoted at checkout, read with
 * Storefront API carts (tokyo-vaults/scripts/check-country-shipping.mjs,
 * result tokyo-vaults/.out/country-shipping.json, expected
 * scripts/data/checkout-shipping-expected.json). Re-read after any change
 * to the market rates; verify.mjs compares the product page with checkout.
 * 2026-12-09: Canada, Malaysia and Thailand left (paid up to 250 g,
 * STANDARD_RATES_USD) and the United Kingdom left (free only on orders of
 * £140+, see standardShippingLine).
 */
export const FREE_STANDARD_COUNTRIES: ReadonlySet<string> = new Set([
  'US',
  'CH',
  'AU',
  'NZ',
  'SG',
  'HK',
  'TW',
  'KR',
]);

/**
 * Standard-shipping price at checkout (USD) by parcel weight, for the
 * destinations where it is not always free: [up to grams (inclusive), USD].
 * Admin read-back 2026-12-09 (backup-markets-discounts-after.json). Over
 * 2 kg the standard option is Japan Post EMS. A parcel heavier than the last
 * row gets no shipping option (Iceland: 2 kg).
 */
export const STANDARD_RATES_USD: Readonly<
  Record<string, ReadonlyArray<readonly [number, number]>>
> = (() => {
  const caLike = (light: number, to5: number, to10: number) =>
    [
      [250, light],
      [2000, 0],
      [5000, to5],
      [10000, to10],
    ] as const;
  const europe = [
    [250, 15],
    [500, 17],
    [1000, 23],
    [2000, 35],
    [5000, 93],
    [10000, 163],
  ] as const;
  return {
    CA: caLike(12, 67, 156),
    MY: caLike(10, 31, 81),
    TH: caLike(10, 31, 81),
    LI: europe,
    AD: europe,
    MC: europe,
    SM: europe,
    IS: europe.slice(0, 4),
    AE: [
      [250, 16],
      [500, 20],
      [1000, 28],
      [2000, 46],
      [5000, 120],
      [10000, 204],
    ] as const,
  };
})();

/**
 * Standard-shipping price (USD) for one parcel of `grams` to `country`:
 * 0 where it is always free, the weight tier otherwise, null when the
 * shop does not ship there or the parcel is too heavy. Weight 0 / unknown
 * counts as the lightest tier (checkout does the same with weight 0).
 * Not for the United Kingdom (its rule is the £140 order minimum).
 */
export function standardUsdFor(
  country: string | null | undefined,
  grams: number | null | undefined,
): number | null {
  const cc = (country ?? '').toUpperCase();
  if (FREE_STANDARD_COUNTRIES.has(cc)) return 0;
  const tiers = STANDARD_RATES_USD[cc];
  if (!tiers) return null;
  const g = grams && grams > 0 ? grams : 0;
  // A weight on a tier boundary matches both tiers at checkout (CA, exactly
  // 250 g: US$12 and US$0 offered, cart 2026-12-09); the buyer can pick the
  // cheaper one, so take the lowest matching price.
  const prices = tiers
    .filter(([max], i) => g >= (i ? tiers[i - 1][0] : 0) && g <= max)
    .map(([, usd]) => usd);
  return prices.length ? Math.min(...prices) : null;
}

/** Destination name when standard shipping there is always free, else null. */
export function freeStandardTo(
  country: string | null | undefined,
): string | null {
  const cc = (country ?? '').toUpperCase();
  if (!cc || !FREE_STANDARD_COUNTRIES.has(cc)) return null;
  if (!SHIP_TO_COUNTRIES.has(cc) || NO_STANDARD_COUNTRIES.has(cc)) return null;
  return destinationName(cc);
}

export interface StandardLine {
  /** Bold part. "Free tracked shipping to …" only where it is free. */
  headline: string;
  detail: string;
}

/**
 * The standard-shipping line for a known buyer country (product page), or
 * null (unknown country, or nothing country-specific to say).
 */
export function standardShippingLine(
  country: string | null | undefined,
): StandardLine | null {
  const cc = (country ?? '').toUpperCase();
  if (!cc || !SHIP_TO_COUNTRIES.has(cc) || NO_STANDARD_COUNTRIES.has(cc)) {
    return null;
  }
  const method = `(${SHIPPING_METHODS.epacket.label.replace(' (tracked)', '')}).`;
  const free = freeStandardTo(cc);
  if (free)
    return {headline: `Free tracked shipping to ${free}`, detail: method};
  if (cc === 'GB') {
    return {
      headline: `Free tracked shipping to ${destinationName(cc)} on orders of £${UK_MIN_ORDER_GBP} or more`,
      detail: `${method} UK orders start at £${UK_MIN_ORDER_GBP} (order total after discounts).`,
    };
  }
  const tiers = STANDARD_RATES_USD[cc];
  if (tiers && tiers[1]?.[1] === 0) {
    return {
      headline: `Tracked shipping to ${destinationName(cc)}: US$${tiers[0][1]} up to ${tiers[0][0]} g, free from ${tiers[0][0]} g to 2 kg`,
      detail: `${method} Parcels over 2 kg go by Japan Post EMS, from US$${tiers[2]?.[1]}.`,
    };
  }
  if (cc === 'IS') {
    return {
      headline: 'Iceland: parcels up to 2 kg only',
      detail: 'Shipping is charged by parcel weight and shown at checkout.',
    };
  }
  return null;
}

/** Short form for the top banner: free destinations only, else null. */
export function bannerShippingLine(
  country: string | null | undefined,
): string | null {
  const cc = (country ?? '').toUpperCase();
  const free = freeStandardTo(cc);
  if (free) return `Free tracked shipping to ${free}`;
  if (cc === 'GB') {
    return `Free tracked shipping to ${destinationName(cc)} on orders of £${UK_MIN_ORDER_GBP}+`;
  }
  return null;
}

/** Standard-shipping cost by destination, for the Shipping page. */
export const STANDARD_COST_ROWS: ReadonlyArray<readonly [string, string]> =
  (() => {
    const names = (ccs: string[]) => ccs.map(destinationName).join(', ');
    const rows: Array<readonly [string, string]> = [
      [
        'Free at any weight',
        `${names([...FREE_STANDARD_COUNTRIES])} (parcels over 2 kg go by Japan Post EMS, also free).`,
      ],
      [
        'United Kingdom',
        `Free on orders of £${UK_MIN_ORDER_GBP} or more (order total after discounts). UK orders start at £${UK_MIN_ORDER_GBP}: below that, checkout shows no shipping options.`,
      ],
    ];
    const tiered = Object.entries(STANDARD_RATES_USD).filter(
      ([, t]) => t[1]?.[1] === 0,
    );
    const byText = new Map<string, string[]>();
    for (const [cc, t] of tiered) {
      const text = `US$${t[0][1]} up to ${t[0][0]} g; free from ${t[0][0]} g to 2 kg; over 2 kg by Japan Post EMS from US$${t[2]?.[1]}.`;
      byText.set(text, [...(byText.get(text) ?? []), cc]);
    }
    for (const [text, ccs] of byText) {
      rows.push([ccs.map((c) => destinationName(c)).join(', '), text]);
    }
    const paid = Object.entries(STANDARD_RATES_USD).filter(
      ([, t]) => t[1]?.[1] !== 0,
    );
    const byFrom = new Map<number, string[]>();
    for (const [cc, t] of paid) {
      byFrom.set(t[0][1], [...(byFrom.get(t[0][1]) ?? []), cc]);
    }
    for (const [from, ccs] of byFrom) {
      const isNote = ccs.includes('IS')
        ? ' Iceland: parcels up to 2 kg only.'
        : '';
      rows.push([
        ccs.map((c) => destinationName(c)).join(', '),
        `From US$${from}, by parcel weight.${isNote}`,
      ]);
    }
    return rows;
  })();

/**
 * The United States in one place (owner 2026-12-26, for US shoppers and AI
 * answers). Built from the figures above; do not retype them on a page. Every
 * line starts with "US orders:" or "Shipping to the United States:", so a
 * reader elsewhere does not take it as their own terms.
 */
const US_FREE = FREE_STANDARD_COUNTRIES.has('US');
const US_DAYS = JAPAN_POST_DAYS.US.air;
const US_EXPRESS_FROM = expressRegionFor('US')?.fromUsd ?? null;
const US_EXPRESS_TEXT =
  US_EXPRESS_FROM == null ? '' : `Express starts at US$${US_EXPRESS_FROM}.`;

/** Product pages, for a visitor whose country is not settled. */
const US_SHIP_TEXT = US_FREE
  ? 'free tracked standard shipping'
  : 'tracked standard shipping';
export const US_ORDERS_LINE = `US orders: ${US_SHIP_TEXT}, ${US_DUTY_SHORT}.`;

/** First paragraph of the Shipping page. */
export const US_SHIPPING_LINE = [
  `Shipping to the United States: tracked${US_DAYS == null ? '' : `, about ${US_DAYS} days after dispatch by standard mail`}.`,
  US_DUTY_RULE,
  US_EXPRESS_TEXT,
]
  .filter(Boolean)
  .join(' ');

/** First two questions of the FAQ (page and FAQPage JSON-LD). */
export const US_FAQ_ITEMS: ReadonlyArray<readonly [string, string]> = [
  [
    'Do you ship to the US, and are import duties included?',
    `Shipping to the United States: yes. Import duties are included on orders under ${US_LIMIT_TEXT}, so there are no extra charges on delivery. On orders of ${US_LIMIT_TEXT} or more, the buyer pays the import duty to the carrier. ${US_FREE ? 'Standard shipping is free and tracked.' : 'Standard shipping is tracked.'}`,
  ],
  [
    'How long does shipping to the US take?',
    [
      US_DAYS == null
        ? 'Shipping to the United States: the time depends on the method you choose at checkout.'
        : `Shipping to the United States: about ${US_DAYS} days after dispatch by standard mail. This is Japan Post’s estimate, not a guarantee.`,
      'The product page shows how soon the item ships.',
      US_EXPRESS_TEXT,
    ]
      .filter(Boolean)
      .join(' '),
  ],
];

/**
 * US_ORDERS_LINE for a visitor whose country is not settled: unknown, or a
 * guess from the network that is not a place we ship to. null for a known
 * destination or a country the visitor chose (their own terms are shown).
 */
export function usOrdersLineFor(
  country: string | null | undefined,
  countryChosen: boolean,
  /** Price of the item: one at the limit or above is not "included". */
  price?: MoneyLike | null,
): string | null {
  if (countryChosen) return null;
  const cc = (country ?? '').toUpperCase();
  if (cc && SHIP_TO_COUNTRIES.has(cc)) return null;
  return usDutyLine(price) === DUTIES.usOver
    ? `US orders: ${US_SHIP_TEXT}. ${DUTIES.usOver}.`
    : US_ORDERS_LINE;
}

/** Checkout runs on the shared store's myshopify domain (one store, 3 sites). */
export const CHECKOUT_DOMAIN_FALLBACK = 'tokyo-spin-vault.myshopify.com';

/** Shown instead of Add to cart for destinations the shop does not ship to. */
export const NO_SHIP_BUTTON_NOTE =
  'We do not ship to your selected country. Choose your country with “Ship to” at the top of the page.';

/**
 * Shown instead of NO_SHIP_BUTTON_NOTE when the buyer has not chosen a country
 * (no customerCountry cookie; the country came only from the geo header).
 * 2026-12-23 A4: the old line read as "we never ship" to visitors and crawlers.
 */
export const NO_COUNTRY_BUTTON_NOTE =
  'Shipping depends on your country. Choose your country with “Ship to” at the top of the page to see shipping options.';

/**
 * Beyblade X parts (PARTS_BUILDER in ~/lib/site), changed 2026-12-09 (ops
 * journal #2617 follow-up): the parts ship like every other product (the
 * store's standard rate; free where FREE_STANDARD_COUNTRIES says so), and
 * the price already includes the shipping cost. Multi-buy offer: Shopify
 * automatic discount gid://shopify/DiscountAutomaticNode/1626529759298
 * "Beyblade X parts: buy 3+ (one full set), save 15%" — 3 or more items of
 * the collection beyblade-x-parts, 15% off, from 2026-12-09 22:30 JST, no
 * end date. Set `live` to false if the discount is ended.
 */
export const PARTS_DISCOUNT = {
  live: true,
  minQuantity: 3,
  percent: 15,
} as const;

export const PARTS_DISCOUNT_LINE = `Buy ${PARTS_DISCOUNT.minQuantity}+ parts (one full set) and save ${PARTS_DISCOUNT.percent}%`;
