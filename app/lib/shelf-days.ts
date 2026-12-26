import type {Storefront} from '@shopify/hydrogen';
import {contentDay, latestDay} from '~/lib/content-day';
import {isOwnProduct} from '~/lib/site';

/**
 * Sitemap date of each shelf: the day its newest item was published (a shelf
 * changes for a reader when an item joins it). No date for a shelf that could
 * not be read.
 */
export async function loadShelfDays(
  storefront: Storefront,
  handles: readonly string[],
): Promise<Record<string, string | undefined>> {
  if (!handles.length) return {};
  try {
    const data = await storefront.query<
      Record<
        string,
        {products: {nodes: Array<{tags: string[]; publishedAt: string}>}} | null
      >
    >(
      `query ShelfDays {
        ${handles
          .map(
            (h, i) =>
              `s${i}: collection(handle: ${JSON.stringify(h)}) { products(first: 20, sortKey: CREATED, reverse: true) { nodes { tags publishedAt } } }`,
          )
          .join('\n')}
      }`,
      {cache: storefront.CacheLong()},
    );
    return Object.fromEntries(
      handles.map((h, i) => [
        h,
        latestDay(
          (data[`s${i}`]?.products.nodes ?? [])
            .filter((p) => isOwnProduct(p))
            .map((p) => contentDay(p)),
        ),
      ]),
    );
  } catch (error) {
    console.error(error);
    return {};
  }
}
