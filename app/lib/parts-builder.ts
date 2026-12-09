import type {Storefront} from '@shopify/hydrogen';
import {PARTS_BUILDER, isOwnProduct} from '~/lib/site';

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
    }
  }
` as const;

/**
 * True when all three part products (Blade / Ratchet / Bit) are on this
 * storefront, are Spin's own and have stock. Entry points to the builder
 * (home, part product pages) are shown only then, so they never link to a
 * builder that would 404. Read one product at a time by handle.
 */
export async function partsBuilderReady(storefront: Storefront): Promise<boolean> {
  try {
    const found = await Promise.all(
      PARTS_BUILDER.parts.map((p) =>
        storefront.query(PART_READY_QUERY, {
          variables: {handle: p.handle},
          cache: storefront.CacheShort(),
        }),
      ),
    );
    return found.every(
      ({product}) =>
        product != null && isOwnProduct(product) && product.availableForSale,
    );
  } catch (error) {
    console.error(error);
    return false;
  }
}
