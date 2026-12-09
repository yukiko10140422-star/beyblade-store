import type {Storefront} from '@shopify/hydrogen';
import {PARTS_BUILDER, isOwnProduct, type PartKey} from '~/lib/site';

const PART_READY_QUERY = `#graphql
  query PartReady(
    $handle: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      id
      tags
      availableForSale
      featuredImage {
        url
        altText
        width
        height
      }
    }
  }
` as const;

export interface PartShowcase {
  key: PartKey;
  label: string;
  image: {
    url: string;
    altText?: string | null;
    width?: number | null;
    height?: number | null;
  } | null;
}

/**
 * The three part products (Blade / Ratchet / Bit) with their first photo,
 * or null unless all three are on this storefront, Spin's own and in stock.
 * Entry points to the builder (home, menu, shelves, part product pages,
 * sitemap) appear only when this is not null, so they never link to a
 * builder that would 404. Read one product at a time by handle.
 */
export async function loadPartsShowcase(
  storefront: Storefront,
): Promise<PartShowcase[] | null> {
  try {
    const found = await Promise.all(
      PARTS_BUILDER.parts.map((p) =>
        storefront.query(PART_READY_QUERY, {
          variables: {handle: p.handle},
          cache: storefront.CacheShort(),
        }),
      ),
    );
    const ok = found.every(
      ({product}) =>
        product != null && isOwnProduct(product) && product.availableForSale,
    );
    if (!ok) return null;
    return PARTS_BUILDER.parts.map((p, i) => ({
      key: p.key,
      label: p.label,
      image: found[i].product?.featuredImage ?? null,
    }));
  } catch (error) {
    console.error(error);
    return null;
  }
}

export async function partsBuilderReady(
  storefront: Storefront,
): Promise<boolean> {
  return (await loadPartsShowcase(storefront)) != null;
}
