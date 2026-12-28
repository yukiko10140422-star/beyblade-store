import {Link, useRouteLoaderData} from 'react-router';
import {Image, Money} from '@shopify/hydrogen';
import type {MoneyV2} from '@shopify/hydrogen/storefront-api-types';
import {parseHandlingDays} from '~/lib/delivery-estimate';
import {cardLabels, hasPriceRange} from '~/lib/card-labels';
import {preOrderCardLine} from '~/lib/pre-order';
import {handlingLabel} from '~/lib/shipping';

type MetaValue = {value: string} | null | undefined;

interface ProductCardProps {
  product: {
    id: string;
    title: string;
    handle: string;
    priceRange: {
      minVariantPrice: MoneyV2;
      maxVariantPrice?: MoneyV2;
    };
    compareAtPriceRange?: {
      minVariantPrice: MoneyV2;
      maxVariantPrice: MoneyV2;
    } | null;
    featuredImage?: {
      id?: string | null;
      altText?: string | null;
      url: string;
      width?: number | null;
      height?: number | null;
    } | null;
    availableForSale?: boolean;
    tags?: string[] | null;
    modelNumber?: MetaValue;
    series?: MetaValue;
    handlingDays?: MetaValue;
    /** Japanese release date of a pre-order (custom.expected_ship_date). */
    expectedShipDate?: MetaValue;
  };
  loading?: 'eager' | 'lazy';
}

/**
 * The price before the sale, or null. Only when the product has one price and
 * one higher compare-at price: with several, the lowest of each can belong to
 * different choices and the pair would be wrong.
 */
function wasPrice({
  priceRange,
  compareAtPriceRange: was,
}: ProductCardProps['product']): MoneyV2 | null {
  if (!was) return null;
  const now = Number(priceRange.minVariantPrice.amount);
  const before = Number(was.minVariantPrice.amount);
  const one =
    before === Number(was.maxVariantPrice.amount) &&
    now === Number(priceRange.maxVariantPrice?.amount ?? now);
  return one && before > now ? was.minVariantPrice : null;
}

/**
 * Product tile: white surface, thin rule, no shadow.
 * Square photo → model number (mono, accent) · series → name → price →
 * dispatch time when known (or "Pre-order").
 */
export function ProductCard({product, loading}: ProductCardProps) {
  const root = useRouteLoaderData<{japanToday?: string}>('root');
  const isPreOrder = product.tags?.some((t) => t.toLowerCase() === 'pre-order');
  const model = product.modelNumber?.value?.trim();
  const line = product.series?.value?.trim();
  const series = line && model?.split('-')[0] !== line && line !== model ? line : null;
  const soldOut = product.availableForSale === false;
  const handling = parseHandlingDays(product.handlingDays?.value);
  const was = wasPrice(product);

  return (
    <Link
      to={`/products/${product.handle}`}
      prefetch="intent"
      className="sv-item group flex flex-col overflow-hidden rounded-[4px] border border-vault-700 bg-white hover:border-holo-500"
    >
      <div className="sv-photo relative aspect-square border-b border-vault-700 bg-white">
        {product.featuredImage ? (
          <Image
            data={product.featuredImage}
            aspectRatio="1/1"
            sizes="(min-width: 1024px) 25vw, 50vw"
            loading={loading}
            alt={product.featuredImage.altText || product.title}
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="flex h-full items-center justify-center p-4 text-center text-xs text-chrome-600">
            No photo yet
          </div>
        )}
        <PhotoLabels labels={soldOut ? ['Sold out', ...cardLabels(product)] : cardLabels(product)} />
      </div>
      <div className="sv-info flex flex-col gap-1 px-2.5 pb-3 pt-2 md:px-3.5 md:pb-3.5 md:pt-3">
        {(model || series) && (
          <span className="text-xs text-chrome-400">
            {model && (
              <span className="font-mono text-[12.5px] font-medium text-holo-500">
                {model}
              </span>
            )}
            {model && series && ' · '}
            {series}
          </span>
        )}
        <span className="sv-name break-words text-[13px] font-semibold leading-snug text-chrome-200 md:text-sm">
          {product.title}
        </span>
        {/* relative: the hidden "Was" (absolute) must stay inside rows that scroll sideways. */}
        {was ? (
          <div className="sv-price relative mt-1.5 flex flex-wrap items-baseline gap-x-[7px] gap-y-0.5 text-sm font-bold text-chrome-200 md:text-base">
            <Money as="span" data={product.priceRange.minVariantPrice} />
            <s className="text-[0.86em] font-normal text-chrome-600">
              <span className="sr-only">Was </span>
              <Money as="span" data={was} />
            </s>
            <span className="self-center rounded-[4px] border border-[#E9BDB8] bg-[#F8E3E0] px-1.5 py-[3px] text-[11px] font-semibold leading-none text-danger-500">
              Sale
            </span>
          </div>
        ) : (
          <span className="sv-price mt-1.5 text-sm font-bold text-chrome-200 md:text-base">
            {hasPriceRange(product.priceRange) && 'From '}
            <Money as="span" data={product.priceRange.minVariantPrice} />
          </span>
        )}
        {soldOut ? null : isPreOrder ? (
          <span className="text-xs text-chrome-400">
            {preOrderCardLine(
              product.expectedShipDate?.value,
              root?.japanToday ?? '',
            )}
          </span>
        ) : (
          handling != null && (
            <span className="sv-dispatch text-xs text-holo-500">
              {handlingLabel(handling)}
            </span>
          )
        )}
      </div>
    </Link>
  );
}

/** On the photo's corner; the photo keeps its size. */
function PhotoLabels({labels}: {labels: string[]}) {
  if (!labels.length) return null;
  return (
    <span className="sv-labels absolute left-1.5 top-1.5 flex flex-col items-start gap-1">
      {labels.map((l) => (
        <span
          key={l}
          className="rounded-[3px] bg-[#1B2230] px-1.5 py-0.5 text-[12px] font-semibold leading-tight text-white"
        >
          {l}
        </span>
      ))}
    </span>
  );
}
