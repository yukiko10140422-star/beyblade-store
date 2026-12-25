import {Suspense} from 'react';
import {Await, Link} from 'react-router';
import {Image, Money} from '@shopify/hydrogen';
import type {ProductItemFragment} from 'storefrontapi.generated';
import {hasPriceRange} from '~/lib/card-labels';
import {isOwnProduct} from '~/lib/site';

const SHOWN = 3;

/**
 * Right under a sold-out button (owner 2026-12-26): three similar items that
 * can be bought now, Shopify's recommendations first, then the same shelf.
 * The space is kept while they load, so nothing below jumps.
 */
export function SimilarInStock({
  related,
  shelf,
}: {
  related: Promise<{productRecommendations?: ProductItemFragment[] | null} | null>;
  shelf: Promise<ProductItemFragment[] | null>;
}) {
  return (
    <Suspense fallback={<div aria-hidden="true" className="h-[236px]" />}>
      <Await
        resolve={Promise.all([related, shelf]).then(([r, s]) => {
          const seen = new Set<string>();
          return [...(r?.productRecommendations ?? []), ...(s ?? [])]
            .filter((p) => {
              if (!p.availableForSale || !isOwnProduct(p) || seen.has(p.id))
                return false;
              seen.add(p.id);
              return true;
            })
            .slice(0, SHOWN);
        })}
        errorElement={null}
      >
        {(items) =>
          items.length ? (
            <section aria-labelledby="similar-in-stock">
              <h2
                id="similar-in-stock"
                className="mb-2 mt-0 text-[15px] font-bold text-chrome-200"
              >
                Similar items in stock
              </h2>
              <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
                {items.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/products/${p.handle}`}
                      prefetch="intent"
                      className="flex h-full flex-col overflow-hidden rounded-[4px] border border-vault-700 bg-white hover:border-holo-500"
                    >
                      {p.featuredImage ? (
                        <Image
                          data={p.featuredImage}
                          sizes="(min-width: 1024px) 150px, 33vw"
                          alt=""
                          className="aspect-square w-full object-contain"
                        />
                      ) : (
                        <span className="block aspect-square w-full" />
                      )}
                      <span className="flex flex-1 flex-col gap-1 p-2">
                        <span className="line-clamp-2 text-[13px] font-semibold leading-snug text-chrome-200">
                          {p.title}
                        </span>
                        <span className="mt-auto text-[13px] font-bold text-chrome-200">
                          {hasPriceRange(p.priceRange) && 'From '}
                          <Money as="span" data={p.priceRange.minVariantPrice} />
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null
        }
      </Await>
    </Suspense>
  );
}
