import type {Route} from './+types/feeds.products[.xml]';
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
 * Prices are always the US / USD context (no $country variable, so Hydrogen
 * does not swap in the visitor's country).
 */
const PAGE_SIZE = 100;
// 2026-12-15: 100 ページ (1 万件) で止まり、Character が 1 万件を超えてフィードが 503 になった → 300 ページ (3 万件)
const MAX_PAGES = 300;

export async function loader({context}: Route.LoaderArgs) {
  let products: FeedProduct[];
  try {
    products = await fetchAllFeedProducts(context.storefront);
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
): Promise<FeedProduct[]> {
  const out: FeedProduct[] = [];
  let after: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res: FeedProductsResult = await storefront.query(
      FEED_PRODUCTS_QUERY,
      {
        variables: {query: SCOPE_QUERY, first: PAGE_SIZE, after},
        cache: storefront.CacheShort(),
      },
    );
    if (res.errors?.length || !res.products) {
      throw new Error('Storefront products query failed');
    }
    const conn = res.products;
    for (const p of conn.nodes) {
      if (!isOwnProduct(p)) continue;
      // Beyblade X parts (one product per part type, 100+ variants each) are
      // left out: more than PAGE_SIZE variants would fail the whole feed,
      // and they are sold through the builder (/build-your-beyblade).
      if (isPartsHandle(p.handle)) continue;
      if (p.variants.pageInfo.hasNextPage) {
        throw new Error(`More than ${PAGE_SIZE} variants: ${p.handle}`);
      }
      out.push(toFeedProduct(p));
    }
    if (!conn.pageInfo.hasNextPage) return out;
    after = conn.pageInfo.endCursor ?? null;
    if (!after) break;
  }
  // Not at the last page: never serve a partial list as the full catalog.
  throw new Error('Product list not read to the last page');
}

function toFeedProduct(p: FeedProductNode): FeedProduct {
  return {
    id: p.id,
    handle: p.handle,
    title: p.title,
    // Shopify の description はタグを消しただけで段落の切れ目がつながる → HTML から作る (2026-11-26)
    description: htmlToPlainText(p.descriptionHtml) || p.description,
    vendor: p.vendor,
    images: p.images.nodes.map((i) => i.url),
    variants: p.variants.nodes,
    preOrder: p.tags.some((t) => t.toLowerCase() === 'pre-order'),
    expectedShipDate: p.expectedShipDate?.value ?? null,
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
  description: string;
  descriptionHtml?: string | null;
  vendor: string;
  tags: string[];
  images: {nodes: Array<{url: string}>};
  variants: {
    nodes: FeedVariant[];
    pageInfo: {hasNextPage: boolean};
  };
  expectedShipDate?: {value: string} | null;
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
  query FeedProducts($query: String!, $first: Int!, $after: String)
  @inContext(country: US, language: EN) {
    products(first: $first, after: $after, query: $query, sortKey: ID) {
      nodes {
        id
        handle
        title
        description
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
