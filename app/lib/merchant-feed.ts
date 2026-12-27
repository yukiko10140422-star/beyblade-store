/**
 * Google Merchant Center product feed (RSS 2.0 + g: namespace).
 *
 * The same file is kept in each Vault store's repo (spin / card / character / game;
 * the stores are separate repos, so nothing is imported across them). The
 * route `app/routes/feeds.products[.xml].tsx` of each store reads its own
 * products (scoped with ~/lib/site) and passes them here in the neutral
 * `FeedProduct` shape. Store-specific rules (condition, category, origin)
 * are decided in the route, using the same helpers as the product page.
 *
 * Rules (FM10): only facts carried by the product data are written. Nothing
 * is invented — no MPN, no availability_date without a date, no brand for
 * "Unbranded".
 * Spec: https://support.google.com/merchants/answer/7052112
 */
import {brandName} from './brand';
import {dayAsTime, type PreOrderState} from './pre-order-state';
import {SHARED_BARCODES} from './shared-barcodes';

export interface FeedVariant {
  /** Storefront GID, e.g. gid://shopify/ProductVariant/123. */
  id: string;
  title: string;
  availableForSale: boolean;
  barcode?: string | null;
  weight?: number | null;
  weightUnit?: string | null;
  price: {amount: string; currencyCode: string};
  compareAtPrice?: {amount: string; currencyCode: string} | null;
  selectedOptions: Array<{name: string; value: string}>;
  image?: {url: string} | null;
}

export interface FeedProduct {
  id: string;
  handle: string;
  title: string;
  description: string;
  vendor: string;
  images: string[];
  variants: FeedVariant[];
  /** Same test as the product page (`pre-order` tag). */
  preOrder: boolean;
  /** Pre-orders only: the same answer as the product page (~/lib/pre-order-state). */
  preOrderState?: PreOrderState | null;
  /**
   * From the same helper as the product page's itemCondition. Products
   * whose condition is not stated are left out of the feed (2026-11-26:
   * Google reads a missing g:condition as "new", so writing them would
   * claim New without a source — Merchant Center misrepresentation).
   */
  condition?: 'new' | 'used';
  googleProductCategory?: string;
}

/**
 * Label of the Merchant Center return policy for items that cannot be returned
 * (owner 2026-12-27): the policy for "used-no-returns" has to exist there. A
 * label it does not know falls back to the default policy (Google answer/14994078).
 * The test is the one of the product page's structured data (offerPolicies:
 * condition New = 14 days, any other condition = no returns).
 */
export const NO_RETURNS_LABEL = 'used-no-returns';

export interface FeedChannel {
  title: string;
  /** Production origin, e.g. https://tokyospinvault.com (no trailing /). */
  origin: string;
  description: string;
}

const MAX_TITLE = 150;
const MAX_DESCRIPTION = 5000;
const MAX_ADDITIONAL_IMAGES = 10;
const GTIN = /^(?:\d{8}|\d{12}|\d{13}|\d{14})$/;
const WEIGHT_UNITS: Record<string, string> = {
  GRAMS: 'g',
  KILOGRAMS: 'kg',
  POUNDS: 'lb',
  OUNCES: 'oz',
};

/** The number at the end of a Shopify GID (stable id for g:id). */
export function gidNumber(gid: string): string {
  return gid.slice(gid.lastIndexOf('/') + 1);
}

/** Everything before the first item. */
export function feedHead(channel: FeedChannel): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '<channel>',
    tag('title', channel.title),
    tag('link', channel.origin),
    tag('description', channel.description),
    '',
  ].join('\n');
}

/** The items of some products, each followed by a line end. */
export function feedItems(
  channel: FeedChannel,
  products: readonly FeedProduct[],
): string {
  return products
    .filter(isFeedable)
    .flatMap((p) => p.variants.map((v) => `${buildItem(channel, p, v)}\n`))
    .join('');
}

export const FEED_TAIL = '</channel>\n</rss>\n';

export function buildFeedXml(
  channel: FeedChannel,
  products: readonly FeedProduct[],
): string {
  return feedHead(channel) + feedItems(channel, products) + FEED_TAIL;
}

/** Number of <item>s buildFeedXml writes (one per variant). */
export function countFeedItems(products: readonly FeedProduct[]): number {
  return products
    .filter(isFeedable)
    .reduce((n, p) => n + p.variants.length, 0);
}

/**
 * A product goes into the feed only when its condition is stated and, for a
 * pre-order (tag pre-order), its day is known: Merchant Center needs
 * g:availability_date for preorder and backorder, and the day is never guessed
 * (owner decision 2026-11-26, ops journal #1265; a released item without
 * custom.ships_by is left out, 2026-12-27).
 */
function isFeedable(p: FeedProduct): boolean {
  if (p.condition !== 'new' && p.condition !== 'used') return false;
  return !p.preOrder || Boolean(p.preOrderState?.day);
}

function buildItem(
  channel: FeedChannel,
  p: FeedProduct,
  v: FeedVariant,
): string {
  const multi = p.variants.length > 1;
  const link = productLink(channel.origin, p.handle, multi ? v : null);
  const singapore = v.price.currencyCode === 'SGD';
  const landing = singapore ? link + (link.includes('?') ? '&' : '?') + 'market=SG' : link;
  const main = https(multi && v.image?.url ? v.image.url : p.images[0]);
  const additional = p.images
    .map(https)
    .filter((u): u is string => Boolean(u) && u !== main)
    .slice(0, MAX_ADDITIONAL_IMAGES);
  const variantTitle =
    multi && v.title && v.title !== 'Default Title' ? ` - ${v.title}` : '';
  const title = clip(`${p.title}${variantTitle}`, MAX_TITLE);
  const description = clip(
    plainText(p.description) || p.title,
    MAX_DESCRIPTION,
  );

  const {price, salePrice} = prices(v);
  const availability = !v.availableForSale
    ? 'out_of_stock'
    : p.preOrder
      ? (p.preOrderState?.availability ?? 'preorder')
      : 'in_stock';
  const availabilityDate =
    v.availableForSale && p.preOrder && p.preOrderState?.day
      ? dayAsTime(p.preOrderState.day)
      : undefined;
  const barcode = (v.barcode ?? '').trim();
  // 複数の商品で同じ JAN は GTIN として出さない (g:identifier_exists は no)
  const gtin = GTIN.test(barcode) && !SHARED_BARCODES.has(barcode) ? barcode : undefined;
  // 店の名前・ブランドなしの印は出さない、表記ゆれはそろえる (app/lib/brand.ts、2026-12-15)
  const brand = brandName(p.vendor);
  const unit = WEIGHT_UNITS[v.weightUnit ?? ''];
  const weight =
    v.weight && v.weight > 0 && unit ? `${trimNumber(v.weight)} ${unit}` : '';

  const lines = [
    tag('g:id', gidNumber(v.id)),
    multi ? tag('g:item_group_id', gidNumber(p.id)) : '',
    tag('title', title),
    tag('description', description),
    tag('link', landing),
    main ? tag('g:image_link', main) : '',
    ...additional.map((u) => tag('g:additional_image_link', u)),
    tag('g:availability', availability),
    availabilityDate ? tag('g:availability_date', availabilityDate) : '',
    tag('g:price', price),
    salePrice ? tag('g:sale_price', salePrice) : '',
    tag('g:condition', p.condition ?? ''),
    p.condition === 'used'
      ? tag('g:return_policy_label', NO_RETURNS_LABEL)
      : '',
    brand ? tag('g:brand', brand) : '',
    gtin ? tag('g:gtin', gtin) : tag('g:identifier_exists', 'no'),
    p.googleProductCategory
      ? tag('g:google_product_category', p.googleProductCategory)
      : '',
    weight ? tag('g:shipping_weight', weight) : '',
    ...(singapore ? ['<g:shipping><g:country>SG</g:country><g:service>Tracked standard</g:service><g:price>0.00 SGD</g:price>' +
      (p.preOrder ? '' : '<g:min_transit_time>9</g:min_transit_time><g:max_transit_time>9</g:max_transit_time>') + '</g:shipping>'] : []),
    ...(singapore && !p.preOrder ? [tag('g:min_handling_time', '5'), tag('g:max_handling_time', '5')] : []),
  ].filter(Boolean);
  return `<item>\n  ${lines.join('\n  ')}\n</item>`;
}

/**
 * Product page URL on the production domain. A variant of a multi-variant
 * product is linked with its selected options (`?Color=Red`), which is what
 * the product page reads (getSelectedProductOptions) — `?variant=<id>` is
 * not read by the page.
 */
function productLink(
  origin: string,
  handle: string,
  variant: FeedVariant | null,
): string {
  const url = `${origin}/products/${encodeURIComponent(handle)}`;
  if (!variant || !variant.selectedOptions.length) return url;
  const qs = new URLSearchParams(
    variant.selectedOptions.map((o) => [o.name, o.value]),
  );
  return `${url}?${qs.toString()}`;
}

/** compareAt above price: price = compareAt, sale_price = price. */
function prices(v: FeedVariant): {price: string; salePrice?: string} {
  const now = money(v.price.amount, v.price.currencyCode);
  const was = v.compareAtPrice;
  if (
    was &&
    was.currencyCode === v.price.currencyCode &&
    Number(was.amount) > Number(v.price.amount)
  ) {
    return {price: money(was.amount, was.currencyCode), salePrice: now};
  }
  return {price: now};
}

function money(amount: string, currency: string): string {
  return `${Number(amount).toFixed(2)} ${currency}`;
}

function https(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('http://')) return `https://${url.slice(7)}`;
  return url.startsWith('https://') ? url : undefined;
}

function plainText(s: string): string {
  return s
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function clip(s: string, max: number): string {
  const chars = Array.from(s);
  return chars.length <= max ? s : `${chars.slice(0, max - 1).join('')}…`;
}

function trimNumber(n: number): string {
  return String(Math.round(n * 1000) / 1000);
}

function tag(name: string, value: string): string {
  return `<${name}>${escapeXml(value)}</${name}>`;
}

// Characters not allowed in XML 1.0 are dropped; & < > " ' are escaped.
// eslint-disable-next-line no-control-regex
const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;

function escapeXml(s: string): string {
  return s
    .replace(INVALID_XML, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
