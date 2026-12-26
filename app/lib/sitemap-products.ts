import type {Storefront} from '@shopify/hydrogen';
import {contentDay} from '~/lib/content-day';
import {SCOPE_QUERY, isOwnProduct} from '~/lib/site';

/**
 * Product sitemaps split into files (2026-12-11, #2774 P0-2).
 *
 * Before: one file, and more than 10,000 products threw, so the whole product
 * sitemap answered 503 and /sitemap/products/2.xml was a 404.
 * Now: /sitemap/products/N.xml holds at most SITEMAP_FILE_SIZE URLs (the
 * protocol limit is 50,000 URLs / 50 MB) and the index lists every file.
 *
 * The index and every file read the same list with the same query and the
 * same variables, so they share the subrequest cache and agree on the count.
 * The list is ordered by product ID (stable), so a product never moves from
 * one file to another while the catalog grows (new products get larger IDs).
 */
export const SITEMAP_FILE_SIZE = 45_000;

/** Storefront page size (the API maximum). */
const PAGE_SIZE = 250;
/** Safety stop: past this the list is treated as unreadable (503), not cut. */
const MAX_PRODUCTS = 500_000;

/** Number of product sitemap files (at least 1: an empty file is still served). */
export function sitemapFileCount(
  total: number,
  size: number = SITEMAP_FILE_SIZE,
): number {
  return Math.max(1, Math.ceil(total / size));
}

/**
 * The URLs of file `page` (1-based), or null when there is no such file.
 * Page 1 always exists, even when the list is empty.
 */
export function sitemapFileSlice<T>(
  items: readonly T[],
  page: number,
  size: number = SITEMAP_FILE_SIZE,
): T[] | null {
  if (!Number.isInteger(page) || page < 1) return null;
  if (page > sitemapFileCount(items.length, size)) return null;
  return items.slice((page - 1) * size, page * size);
}

/** Every Spin product handle, read to the last page (throws when it cannot). */
export async function loadSitemapProductHandles(
  storefront: Storefront,
): Promise<SitemapProduct[]> {
  const seen = new Set<string>();
  const out: SitemapProduct[] = [];
  let after: string | null = null;
  for (;;) {
    const res: SitemapProductsResult = await storefront.query(
      SITEMAP_PRODUCTS_QUERY,
      {
        variables: {query: SCOPE_QUERY, first: PAGE_SIZE, after},
        cache: storefront.CacheLong(),
      },
    );
    const conn = res.products;
    for (const node of conn.nodes) {
      // Pages are cached one by one; a stale and a fresh page can overlap.
      if (!isOwnProduct(node) || seen.has(node.id)) continue;
      seen.add(node.id);
      out.push({handle: node.handle, lastmod: contentDay(node)});
    }
    if (out.length > MAX_PRODUCTS) {
      throw new Error(`sitemap: more than ${MAX_PRODUCTS} products`);
    }
    if (!conn.pageInfo.hasNextPage) return out;
    after = conn.pageInfo.endCursor ?? null;
    if (!after) throw new Error('sitemap: next page without a cursor');
  }
}

export interface SitemapProduct {
  handle: string;
  lastmod?: string;
}

interface SitemapProductsResult {
  products: {
    nodes: Array<{
        id: string;
        handle: string;
        tags: string[];
        publishedAt: string;
        images: {nodes: Array<{url: string}>};
      }>;
    pageInfo: {hasNextPage: boolean; endCursor?: string | null};
  };
}

const SITEMAP_PRODUCTS_QUERY = `#graphql
  query SitemapProducts(
    $query: String!
    $first: Int!
    $after: String
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    products(first: $first, after: $after, query: $query, sortKey: ID) {
      nodes {
        id
        handle
        tags
        publishedAt
        images(first: 4) {
          nodes {
            url
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
` as const;
