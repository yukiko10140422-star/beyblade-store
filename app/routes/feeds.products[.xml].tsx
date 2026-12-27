import type {Route} from './+types/feeds.products[.xml]';
import {campaignNow} from '~/lib/campaign';
import {freshDescription} from '~/lib/pre-order';
import {japanDay, preOrderState} from '~/lib/pre-order-state';
import {htmlToPlainText} from '~/lib/plain-text';
import {SITE_URL} from '~/lib/constants';
import {
  GOOGLE_PRODUCT_CATEGORY,
  SCOPE_QUERY,
  SITE,
  isOwnProduct,
  isPartsHandle,
} from '~/lib/site';
import {getItemCondition} from '~/lib/bey-attributes';
import {
  buildFeedXml,
  countFeedItems,
  type FeedProduct,
  type FeedVariant,
} from '~/lib/merchant-feed';

/**
 * Google Merchant Center feed: /feeds/products.xml
 *
 * Every Spin product (SCOPE_QUERY + isOwnProduct, the same test as the
 * product page's 404), read page by page to the last page. If the list
 * cannot be read completely the route answers 503 instead of a partial feed.
 * Without an explicit market=SG, prices stay in the US context.
 */
/**
 * The API maximum. 2026-12-27: with 250 a page and without the plain
 * `description` (Shopify makes it from the HTML; every product has HTML text)
 * the 11,004 Character items are read in about half the time.
 */
const PAGE_SIZE = 250;
const MAX_VARIANTS = 100;
// 2026-12-15: 100 ページ (1 万件) で止まり、Character が 1 万件を超えてフィードが 503 になった → 300 ページ (3 万件)
const MAX_PAGES = 300;

export async function loader({context, request}: Route.LoaderArgs) {
  const market = new URL(request.url).searchParams.get('market') === 'SG' ? 'SG' : 'US';
  let products: FeedProduct[];
  try {
    products = await fetchAllFeedProducts(
      context.storefront,
      market,
      campaignNow(request),
    );
  } catch {
    return new Response('Feed temporarily unavailable', {
      status: 503,
      headers: {'Cache-Control': 'no-store', 'Retry-After': '300'},
    });
  }
  const body = buildFeedXml(
    {
      title: SITE.name,
      origin: SITE_URL,
      description: 'Japanese Beyblade from Tokyo Spin Vault.',
    },
    products,
  );
  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
      'X-Feed-Items': String(countFeedItems(products)),
    },
  });
}

async function fetchAllFeedProducts(
  storefront: Route.LoaderArgs['context']['storefront'],
  market: 'US' | 'SG',
  /** The time, or ?campaign-now= on a preview. */
  now: number,
): Promise<FeedProduct[]> {
  const out: FeedProduct[] = [];
  const today = japanDay(now);
  let after: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res: FeedProductsResult = await storefront.query(
      FEED_PRODUCTS_QUERY,
      {
        variables: {query: SCOPE_QUERY, first: PAGE_SIZE, after, feedCountry: market},
        cache: storefront.CacheShort(),
      },
    );
    if (res.errors?.length || !res.products) {
      throw new Error('Storefront products query failed');
    }
    const conn = res.products;
    for (const p of conn.nodes) {
      if (!isOwnProduct(p)) continue;
      if (p.variants.nodes.some((v) => v.price.currencyCode !== (market === 'SG' ? 'SGD' : 'USD'))) {
        throw new Error('Feed price currency does not match the market');
      }
      // Beyblade X parts (one product per part type, 100+ variants each) are
      // left out: more than PAGE_SIZE variants would fail the whole feed,
      // and they are sold through the builder (/build-your-beyblade).
      if (isPartsHandle(p.handle)) continue;
      if (p.variants.pageInfo.hasNextPage) {
        throw new Error(`More than ${MAX_VARIANTS} variants: ${p.handle}`);
      }
      out.push(toFeedProduct(p, today));
    }
    if (!conn.pageInfo.hasNextPage) return out;
    after = conn.pageInfo.endCursor ?? null;
    if (!after) break;
  }
  // Not at the last page: never serve a partial list as the full catalog.
  throw new Error('Product list not read to the last page');
}

function toFeedProduct(p: FeedProductNode, today: string): FeedProduct {
  const preOrder = p.tags.some((t) => t.toLowerCase() === 'pre-order');
  return {
    id: p.id,
    handle: p.handle,
    title: p.title,
    // Shopify の description はタグを消しただけで段落の切れ目がつながる → HTML から作る (2026-11-26)
    description: htmlToPlainText(
      freshDescription(p.descriptionHtml ?? '', p.shipsBy?.value, today),
    ),
    vendor: p.vendor,
    images: p.images.nodes.map((i) => i.url),
    variants: p.variants.nodes,
    preOrder,
    preOrderState: preOrder
      ? preOrderState({
          releaseDate: p.expectedShipDate?.value,
          shipsBy: p.shipsBy?.value,
          today,
        })
      : null,
    // Same source as the product page (beyblade.condition, else
    // ebay.condition). Not stated → left out of the feed (merchant-feed.ts).
    condition: getItemCondition(p)?.og,
    googleProductCategory: GOOGLE_PRODUCT_CATEGORY,
  };
}

interface FeedProductNode {
  id: string;
  handle: string;
  title: string;
  descriptionHtml?: string | null;
  vendor: string;
  tags: string[];
  images: {nodes: Array<{url: string}>};
  variants: {
    nodes: FeedVariant[];
    pageInfo: {hasNextPage: boolean};
  };
  expectedShipDate?: {value: string} | null;
  shipsBy?: {value: string} | null;
  condition?: {value: string} | null;
  ebayCondition?: {value: string} | null;
}

interface FeedProductsResult {
  errors?: unknown[];
  products?: {
    nodes: FeedProductNode[];
    pageInfo: {hasNextPage: boolean; endCursor?: string | null};
  } | null;
}

const FEED_PRODUCTS_QUERY = `#graphql
  query FeedProducts($query: String!, $first: Int!, $after: String, $feedCountry: CountryCode!)
  @inContext(country: $feedCountry, language: EN) {
    products(first: $first, after: $after, query: $query, sortKey: ID) {
      nodes {
        id
        handle
        title
        descriptionHtml
        vendor
        tags
        images(first: 11) {
          nodes {
            url
          }
        }
        variants(first: 100) {
          nodes {
            id
            title
            availableForSale
            barcode
            weight
            weightUnit
            price {
              amount
              currencyCode
            }
            compareAtPrice {
              amount
              currencyCode
            }
            selectedOptions {
              name
              value
            }
            image {
              url
            }
          }
          pageInfo {
            hasNextPage
          }
        }
        expectedShipDate: metafield(namespace: "custom", key: "expected_ship_date") {
          value
        }
        shipsBy: metafield(namespace: "custom", key: "ships_by") {
          value
        }
        condition: metafield(namespace: "beyblade", key: "condition") {
          value
        }
        ebayCondition: metafield(namespace: "ebay", key: "condition") {
          value
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
` as const;
