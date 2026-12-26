/**
 * Live prices and stock inside guide articles. The article itself never holds
 * a price: it holds empty marks, and the loader fills them from the Storefront
 * API on every request.
 *
 *   <b data-price="<product handle>">                  price of that product
 *   <b data-price="bit:<name>" | "ratchet:<name>">     price of that part (the
 *       name is the option value, encoded as in the product link:
 *       bit:B+%28Ball%29+%5BUX-21%5D)
 *   <p class="bx-combo__sum">… <b data-sum></b></p>    total of the prices in the
 *       same bx-combo
 *   <a class="bx-tile" data-part="bit:… | ratchet:…">  gets is-out when sold out
 *
 * Fail safe: a price that cannot be read stays empty (the page hides or skips
 * it), a total with any price missing is left out with its label, and a tile is
 * marked only when Shopify says the part is not for sale, never when it could
 * not be read.
 */
import type {Storefront} from '@shopify/hydrogen';
import {MONEY_FRAGMENT} from '~/lib/fragments';
import {PARTS_DISCOUNT} from '~/lib/shipping';
import {PARTS_BUILDER, isOwnProduct} from '~/lib/site';

export interface LiveItem {
  /** Variant id, for the "Add these parts" button. */
  id?: string;
  amount: string;
  currencyCode: string;
  available: boolean;
  /** In the collection of the "buy 3+ parts" discount (PARTS_DISCOUNT). */
  inOffer?: boolean;
  /** A single part (not a whole Bey). */
  part?: boolean;
}
/** null: not found, not ours, or not readable now. */
export type LiveLookup = (ref: string) => LiveItem | null;

/** Collection of the automatic discount (see PARTS_DISCOUNT). */
const PARTS_OFFER = 'beyblade-x-parts';

const PART_REF = /^(bit|ratchet|blade):([\s\S]+)$/;

/** Opening tag of an element that carries the attribute, quotes respected. */
const ATTRS = `(?:"[^"]*"|'[^']*'|[^'">])*?`;
const PRICE = new RegExp(
  `(<b\\b${ATTRS}\\sdata-price="([^"]*)"${ATTRS}>)[^<]*(<\\/b>)`,
  'gi',
);
const PART_TAG = new RegExp(`<a\\b${ATTRS}\\sdata-part="([^"]*)"${ATTRS}>`, 'gi');
const SUM_ROW =
  /<p\b[^>]*\bbx-combo__sum\b[^>]*>[\s\S]*?<b\b[^>]*\bdata-sum\b[^>]*>[^<]*<\/b>[\s\S]*?<\/p>/gi;
const COMBO_START = /(?=<div\b[^>]*\bclass="(?:[^"]*\s)?bx-combo(?:\s[^"]*)?")/i;

/**
 * "Add these 3 parts" for one combo (owner 2026-12-26): a plain form that the
 * page submits in the background; without script it posts to the cart page.
 * "" when an item has no id. Only called when every item is for sale.
 */
export function addComboForm(refs: string[], lookup: LiveLookup): string {
  const ids = refs.map((r) => lookup(r)?.id);
  if (refs.length < 2 || ids.some((id) => !id)) return '';
  const input = JSON.stringify({
    action: 'LinesAdd',
    inputs: {lines: ids.map((merchandiseId) => ({merchandiseId, quantity: 1}))},
  }).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const parts = refs.every((r) => lookup(r)?.part);
  return `<form class="bx-add" method="post" action="/cart" data-add-combo><input type="hidden" name="cartFormInput" value="${input}"><input type="hidden" name="redirectTo" value="/cart"><button type="submit">Add these ${refs.length} ${parts ? 'parts' : 'items'}</button></form>`;
}

const unescape = (s: string) => s.replace(/&amp;/g, '&');

/** "bit:B+%28Ball%29+%5BUX-21%5D" → product handle and option value. */
export function parseLiveRef(
  ref: string,
): {handle: string; option: string | null} | null {
  const raw = unescape(ref).trim();
  if (!raw) return null;
  const part = PART_REF.exec(raw);
  if (!part) return {handle: raw, option: null};
  const def = PARTS_BUILDER.parts.find((p) => p.key === part[1]);
  if (!def) return null;
  try {
    // Same encoding as the product link's query string: + is a space.
    const option = decodeURIComponent(part[2].replace(/\+/g, ' '));
    return {handle: def.handle, option};
  } catch {
    return null;
  }
}

/** Every reference used by the article's marks. */
export function liveRefs(html: string): string[] {
  const refs = new Set<string>();
  for (const m of html.matchAll(PRICE)) refs.add(m[2]);
  for (const m of html.matchAll(PART_TAG)) refs.add(m[1]);
  return [...refs];
}

/** Same form as <Money> and the parts builder ("$31.33", "CA$42.90"). */
export function formatLiveMoney(amount: number, currencyCode: string): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currencyCode,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currencyCode}`;
  }
}

/** Total of one combo, or null when a part is missing or sold out. */
function comboTotal(refs: string[], lookup: LiveLookup): string | null {
  const items = refs.map(lookup);
  if (!items.length) return null;
  let cents = 0;
  for (const item of items) {
    const n = Number(item?.amount);
    if (!item?.available || !Number.isFinite(n)) return null;
    if (item.currencyCode !== items[0]?.currencyCode) return null;
    cents += Math.round(n * 100);
  }
  return formatLiveMoney(cents / 100, (items[0] as LiveItem).currencyCode);
}

/**
 * The article's own sentence about the parts discount, right after the total.
 * It is taken out of a combo that has fewer than 3 parts of the offer: carts
 * read 2026-12-26, a combo with one item outside it got no discount at all.
 */
const OFFER_LINE = /<p\b[^>]*>(?:(?!<\/p>)[\s\S])*\b15% comes off\b(?:(?!<\/p>)[\s\S])*<\/p>/gi;

function withoutFalseOffer(chunk: string, lookup: LiveLookup): string {
  const refs = [...chunk.matchAll(PRICE)].map((m) => m[2]);
  // Not a combo, or something could not be read: the text stays as written.
  if (!refs.length || refs.some((r) => lookup(r)?.inOffer === undefined)) {
    return chunk;
  }
  return refs.filter((r) => lookup(r)?.inOffer).length >= PARTS_DISCOUNT.minQuantity
    ? chunk
    : chunk.replace(OFFER_LINE, '');
}

export function applyLive(html: string, lookup: LiveLookup): string {
  return html
    .split(COMBO_START)
    .map((c, i) => (i ? withoutFalseOffer(c, lookup) : c))
    .map((chunk) =>
      chunk.replace(SUM_ROW, (row, at: number) => {
        const refs = [...chunk.slice(0, at).matchAll(PRICE)].map((m) => m[2]);
        const total = comboTotal(refs, lookup);
        return total
          ? row.replace(/(<b\b[^>]*\bdata-sum\b[^>]*>)[^<]*/i, (_, tag: string) => tag + total) +
              addComboForm(refs, lookup)
          : '';
      }),
    )
    .join('')
    .replace(PRICE, (_, open: string, ref: string, close: string) => {
      const item = lookup(ref);
      if (!item) return open + close;
      return (
        open +
        (item.available
          ? formatLiveMoney(Number(item.amount), item.currencyCode)
          : 'Sold out') +
        close
      );
    })
    .replace(PART_TAG, (tag, ref: string) =>
      lookup(ref)?.available === false
        ? tag.replace(/\sclass="([^"]*)"/i, (_, c: string) => ` class="${c} is-out"`)
        : tag,
    );
}

/** Fill the article's marks. No marks: no request. Never throws. */
export async function withLivePrices(
  html: string,
  storefront: Storefront,
): Promise<string> {
  const refs = liveRefs(html);
  if (!refs.length) return html;
  const handles = new Set(
    refs.map((r) => parseLiveRef(r)?.handle).filter((h): h is string => !!h),
  );
  const products = new Map(
    await Promise.all(
      [...handles].map(async (handle) => {
        try {
          const {product} = await storefront.query(ARTICLE_LIVE_PRODUCT_QUERY, {
            variables: {handle},
            cache: storefront.CacheShort(),
          });
          return [handle, product && isOwnProduct(product) ? product : null] as const;
        } catch {
          return [handle, null] as const; // the article still renders
        }
      }),
    ),
  );
  return applyLive(html, (ref) => {
    const at = parseLiveRef(ref);
    const product = at ? products.get(at.handle) : null;
    if (!at || !product) return null;
    // A part: the variant with exactly this name. A product: the variant its
    // page opens with.
    const variant =
      at.option === null
        ? product.selectedOrFirstAvailableVariant
        : product.variants.nodes.find((v) =>
            v.selectedOptions.some((o) => o.value === at.option),
          );
    return variant
      ? {
          id: variant.id,
          ...variant.price,
          available: variant.availableForSale,
          inOffer: product.collections.nodes.some((c) => c.handle === PARTS_OFFER),
          part:
            at.option !== null || /\bPart\b|\bBlade Only\b/i.test(product.title),
        }
      : null;
  });
}

// 250 variants is the Storefront limit per page. A part past it is "not
// found" and its price stays empty (the builder page throws in that case).
export const ARTICLE_LIVE_PRODUCT_QUERY = `#graphql
  ${MONEY_FRAGMENT}
  query ArticleLiveProduct(
    $handle: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      id
      title
      tags
      collections(first: 50) {
        nodes {
          handle
        }
      }
      selectedOrFirstAvailableVariant {
        id
        availableForSale
        price {
          ...Money
        }
      }
      variants(first: 250) {
        nodes {
          id
          availableForSale
          price {
            ...Money
          }
          selectedOptions {
            name
            value
          }
        }
      }
    }
  }
` as const;
