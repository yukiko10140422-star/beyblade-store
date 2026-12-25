import {Fragment, Suspense} from 'react';
import {Await, Link, useRouteLoaderData} from 'react-router';
import {Image} from '@shopify/hydrogen';
import clsx from 'clsx';
import type {PartShowcase} from '~/lib/parts-builder';
import {
  PARTS_DISCOUNT,
  PARTS_DISCOUNT_LINE,
  freeStandardTo,
} from '~/lib/shipping';
import {PARTS_BUILDER} from '~/lib/site';

/**
 * "Build your own Beyblade X" — the parts builder as the store's feature
 * (owner 2026-12-09). The picture is the three parts (Blade + Ratchet + Bit,
 * each product's first photo) put together. Text is facts only:
 * - "Free shipping" only where checkout is free at every weight and the
 *   buyer's country is known (freeStandardTo).
 * - The 15% multi-buy line only while the Shopify automatic discount is live
 *   (PARTS_DISCOUNT.live).
 * Nothing renders unless all three part products are live (showcase null).
 */
export function PartsBuilderPromo({
  showcase,
  variant = 'hero',
}: {
  showcase: Promise<PartShowcase[] | null> | PartShowcase[] | null;
  variant?: 'hero' | 'strip';
}) {
  return (
    <Suspense fallback={null}>
      <Await resolve={showcase} errorElement={null}>
        {(parts) =>
          parts ? (
            variant === 'hero' ? (
              <HeroBand parts={parts} />
            ) : (
              <Strip />
            )
          ) : null
        }
      </Await>
    </Suspense>
  );
}

function Offers({className}: {className?: string}) {
  const root = useRouteLoaderData<{buyerCountry?: string | null}>('root');
  const freeTo = freeStandardTo(root?.buyerCountry ?? null);
  if (!freeTo && !PARTS_DISCOUNT.live) return null;
  return (
    <ul
      className={clsx(
        'm-0 flex list-none flex-col gap-1.5 p-0 text-[15px] font-semibold md:text-[17px]',
        className,
      )}
    >
      {freeTo && (
        <li className="text-chrome-200">
          <span aria-hidden="true">✓ </span>Free shipping to {freeTo}
        </li>
      )}
      {PARTS_DISCOUNT.live && (
        <li className="text-holo-500">
          <span aria-hidden="true">✓ </span>
          {PARTS_DISCOUNT_LINE}
        </li>
      )}
    </ul>
  );
}

function HeroBand({parts}: {parts: PartShowcase[]}) {
  return (
    <section
      className="mx-auto max-w-[1200px] px-4 pb-6 pt-4 md:px-10 md:pb-8 md:pt-8"
      data-builder-promo
      aria-labelledby="builder-promo-title"
    >
      <div className="grid grid-cols-1 items-center gap-6 rounded-[6px] border-2 border-holo-500 bg-white p-5 shadow-sm md:grid-cols-2 md:gap-10 md:p-8">
        <figure
          // The photos share the column: never wider than it (they covered the text at 768–1100px).
          className="m-0 mx-auto grid w-full max-w-[520px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 md:order-last lg:gap-3"
          aria-label="A Blade, a Ratchet and a Bit"
        >
          {parts.map((p, i) => (
            <Fragment key={p.key}>
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className="text-[26px] font-bold text-holo-500 lg:text-[40px]"
                >
                  +
                </span>
              )}
              <div className="flex min-w-0 flex-col items-center gap-1">
                {p.image ? (
                  <Image
                    data={p.image}
                    alt={p.image.altText ?? p.label}
                    aspectRatio="1/1"
                    sizes="(min-width: 768px) 140px, 84px"
                    loading="eager"
                    className="w-full rounded-[4px] border border-vault-700 object-contain"
                  />
                ) : (
                  <span className="block aspect-square w-full rounded-[4px] border border-vault-700" />
                )}
                <span className="text-[12px] font-semibold uppercase tracking-wide text-chrome-400 md:text-[13px]">
                  {p.label}
                </span>
              </div>
            </Fragment>
          ))}
        </figure>
        <div className="flex flex-col gap-3">
          <span className="text-[12px] font-semibold uppercase tracking-wide text-holo-500">
            New: single parts
          </span>
          <h2
            id="builder-promo-title"
            className="m-0 text-[26px] font-bold leading-tight text-chrome-200 md:text-[38px]"
          >
            Build your own Beyblade X
          </h2>
          <p className="m-0 max-w-[32em] text-[14px] md:text-[16px]">
            Pick one Blade, one Ratchet and one Bit. Takara Tomy parts (Japanese
            release), new and unused, taken out of retail sets.
          </p>
          <Offers />
          <Link
            to={PARTS_BUILDER.path}
            prefetch="intent"
            className="mt-1 flex h-[50px] w-full items-center justify-center rounded-[4px] bg-holo-500 px-[26px] text-[16px] font-semibold text-white hover:bg-holo-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-holo-500 sm:w-auto sm:self-start"
          >
            Build yours
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Short entry for shelves (new arrivals) and other pages. */
function Strip() {
  return (
    <Link
      to={PARTS_BUILDER.path}
      prefetch="intent"
      data-builder-strip
      className="mb-5 flex flex-col gap-2 rounded-[4px] border-2 border-holo-500 bg-white px-4 py-3 text-sm text-chrome-200 hover:bg-vault-900 sm:flex-row sm:items-center sm:justify-between"
    >
      <span>
        <b className="font-semibold">Build your own Beyblade X:</b> pick one
        Blade, one Ratchet and one Bit.
        {PARTS_DISCOUNT.live && (
          <span className="ml-1 font-semibold text-holo-500">
            {PARTS_DISCOUNT_LINE}.
          </span>
        )}
      </span>
      <span className="shrink-0 font-semibold text-holo-500">
        Build yours →
      </span>
    </Link>
  );
}
