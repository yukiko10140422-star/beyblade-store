import type {Storefront} from '@shopify/hydrogen';
import {SHELVES, isOwnProduct} from '~/lib/site';

/**
 * Number of Spin products on each shelf, so entry points (header, home,
 * empty cart) only show shelves that have something. The collections are
 * shared by the three Vault sites, so products are counted with
 * isOwnProduct. The first 250 of every shelf come in one request; a shelf
 * whose first page has no Spin product but has more pages is read on, page by
 * page, until a Spin product turns up (2026-12-01, #1622: another store's
 * products could fill the first 250 and hide the shelf). If that is still
 * undecided after MAX_PAGES pages, the shelf is kept (never hide on doubt).
 */
const SHELF_COUNTS_QUERY = `#graphql
  fragment ShelfCountProducts on Collection {
    products(first: 250) {
      nodes {
        tags
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
  query ShelfCounts($country: CountryCode, $language: LanguageCode)
  @inContext(country: $country, language: $language) {
    beybladeX: collection(handle: "beyblade-x") {
      ...ShelfCountProducts
    }
    preOrder: collection(handle: "pre-order") {
      ...ShelfCountProducts
    }
    starters: collection(handle: "starters") {
      ...ShelfCountProducts
    }
    boosters: collection(handle: "boosters") {
      ...ShelfCountProducts
    }
    randomBoosters: collection(handle: "random-boosters") {
      ...ShelfCountProducts
    }
    singleBeys: collection(handle: "single-beys") {
      ...ShelfCountProducts
    }
    sets: collection(handle: "beyblade-sets-bundles") {
      ...ShelfCountProducts
    }
    launchers: collection(handle: "launchers-accessories") {
      ...ShelfCountProducts
    }
    stadiums: collection(handle: "stadiums") {
      ...ShelfCountProducts
    }
    parts: collection(handle: "parts-accessories") {
      ...ShelfCountProducts
    }
    limited: collection(handle: "rare-exclusive") {
      ...ShelfCountProducts
    }
    blades: collection(handle: "beyblade-x-blades") {
      ...ShelfCountProducts
    }
    ratchets: collection(handle: "beyblade-x-ratchets") {
      ...ShelfCountProducts
    }
    bits: collection(handle: "beyblade-x-bits") {
      ...ShelfCountProducts
    }
    all: collection(handle: "all-beyblades") {
      ...ShelfCountProducts
    }
  }
` as const;

const ALIAS_TO_HANDLE: Record<string, string> = {
  beybladeX: 'beyblade-x',
  preOrder: 'pre-order',
  starters: 'starters',
  boosters: 'boosters',
  randomBoosters: 'random-boosters',
  singleBeys: 'single-beys',
  sets: 'beyblade-sets-bundles',
  launchers: 'launchers-accessories',
  stadiums: 'stadiums',
  parts: 'parts-accessories',
  limited: 'rare-exclusive',
  blades: 'beyblade-x-blades',
  ratchets: 'beyblade-x-ratchets',
  bits: 'beyblade-x-bits',
  all: 'all-beyblades',
};

const SHELF_PAGE_QUERY = `#graphql
  query ShelfCountPage(
    $handle: String!
    $after: String
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    collection(handle: $handle) {
      products(first: 250, after: $after) {
        nodes {
          tags
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  }
` as const;

/** Same page limit as the shelf page (8 x 250). */
const MAX_PAGES = 8;

type CountPage = {
  products: {
    nodes: Array<{tags: string[]}>;
    pageInfo: {hasNextPage: boolean; endCursor?: string | null};
  };
} | null;

/** Own products on later pages of one shelf; 1 (keep) when undecided. */
async function countLaterPages(
  storefront: Storefront,
  handle: string,
  cursor: string | null | undefined,
): Promise<number> {
  let after = cursor;
  for (let page = 2; page <= MAX_PAGES && after; page++) {
    const res = (await storefront.query(SHELF_PAGE_QUERY, {
      variables: {handle, after},
      cache: storefront.CacheLong(),
    })) as {collection: CountPage};
    const products = res.collection?.products;
    if (!products) return 0;
    const own = products.nodes.filter(isOwnProduct).length;
    if (own > 0) return own;
    if (!products.pageInfo.hasNextPage) return 0;
    after = products.pageInfo.endCursor;
  }
  return 1;
}

export type ShelfCounts = Record<string, number>;

/** handle → Spin product count; null when the counts could not be read. */
export async function loadShelfCounts(
  storefront: Storefront,
): Promise<ShelfCounts | null> {
  try {
    const res = (await storefront.query(SHELF_COUNTS_QUERY, {
      cache: storefront.CacheLong(),
    })) as Record<string, CountPage>;
    const out: ShelfCounts = {};
    const later: Array<Promise<void>> = [];
    for (const [alias, handle] of Object.entries(ALIAS_TO_HANDLE)) {
      const products = res[alias]?.products;
      const own = (products?.nodes ?? []).filter(isOwnProduct).length;
      out[handle] = own;
      if (own === 0 && products?.pageInfo.hasNextPage) {
        later.push(
          countLaterPages(storefront, handle, products.pageInfo.endCursor).then(
            (n) => {
              out[handle] = n;
            },
          ),
        );
      }
    }
    await Promise.all(later);
    return out;
  } catch (error) {
    console.error('Shelf counts query failed:', error);
    return null;
  }
}

/** Shelves to offer as entry points (all of them when counts are unknown). */
export function visibleShelves(counts: ShelfCounts | null | undefined) {
  if (!counts) return SHELVES;
  return SHELVES.filter((s) => (counts[s.handle] ?? 0) > 0);
}
