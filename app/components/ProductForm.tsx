import {useState} from 'react';
import {Link, useNavigate} from 'react-router';
import {type MappedProductOptions} from '@shopify/hydrogen';
import type {
  Maybe,
  ProductOptionValueSwatch,
} from '@shopify/hydrogen/storefront-api-types';
import {AddToCartButton} from './AddToCartButton';
import {useAside} from './Aside';
import type {ProductFragment} from 'storefrontapi.generated';
import clsx from 'clsx';
import {filterParts} from '~/lib/part-filter';

/** Options with more values than this get a name filter (parts products). */
const MANY_VALUES = 20;

export function ProductForm({
  productOptions,
  selectedVariant,
  isPreOrder = false,
  expectedShipDate,
  maxQuantity = 99,
  blockedReason,
  showOptions = true,
}: {
  productOptions: MappedProductOptions[];
  selectedVariant: ProductFragment['selectedOrFirstAvailableVariant'];
  isPreOrder?: boolean;
  expectedShipDate?: string;
  /** Known stock (one-of-a-kind singles = 1 → quantity picker is hidden). */
  maxQuantity?: number;
  /** Set when the buyer's country is one the shop does not ship to. */
  blockedReason?: string;
  /** false: the page has its own option picker (part pages). */
  showOptions?: boolean;
}) {
  const navigate = useNavigate();
  const {open} = useAside();
  const [quantity, setQuantity] = useState(1);
  const [optionFilter, setOptionFilter] = useState<Record<string, string>>({});
  const max = Math.max(1, Math.min(99, maxQuantity));
  return (
    <div className="space-y-6">
      {(showOptions ? productOptions : []).map((option) => {
        if (option.optionValues.length === 1) return null;
        // Long lists (the Blade / Ratchet / Bit parts, 119–131 choices): a name
        // filter, in stock first (2026-12-23 parts item 2). Short lists as before.
        const long = option.optionValues.length > MANY_VALUES;
        const values = long
          ? filterParts(option.optionValues, optionFilter[option.name] ?? '')
          : option.optionValues;

        return (
          <div key={option.name}>
            <h5 className="font-heading text-xs text-vault-50 mb-3 font-semibold">
              {option.name}
              {long && (
                <span className="ml-2 font-normal text-chrome-400">
                  ({option.optionValues.filter((v) => v.available).length} in
                  stock)
                </span>
              )}
            </h5>
            {long && (
              <input
                type="search"
                value={optionFilter[option.name] ?? ''}
                onChange={(e) =>
                  setOptionFilter((prev) => ({
                    ...prev,
                    [option.name]: e.target.value,
                  }))
                }
                placeholder={`Find a ${option.name.toLowerCase()} (e.g. name or BX-35)`}
                aria-label={`Find a ${option.name.toLowerCase()}`}
                className="mb-3 w-full max-w-xs rounded-[4px] border border-vault-700 bg-white px-2 py-1 text-sm"
              />
            )}
            {long && values.length === 0 && (
              <p className="mb-2 text-sm text-chrome-400">
                No {option.name.toLowerCase()} matches.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {values.map((value) => {
                const {
                  name,
                  handle,
                  variantUriQuery,
                  selected,
                  available,
                  exists,
                  isDifferentProduct,
                  swatch,
                } = value;

                const optionClasses = clsx(
                  'px-4 py-2 rounded-[4px] border text-sm font-heading transition-all duration-200',
                  selected
                    ? 'border-holo-500 bg-holo-50 text-holo-600 font-semibold'
                    : 'border-vault-700 bg-vault-900 text-vault-50 hover:border-holo-300 hover:bg-vault-800',
                  !available && 'opacity-30 cursor-not-allowed',
                  !exists && 'hidden',
                );

                if (isDifferentProduct) {
                  return (
                    <Link
                      className={optionClasses}
                      key={option.name + name}
                      prefetch="intent"
                      preventScrollReset
                      replace
                      to={`/products/${handle}?${variantUriQuery}`}
                    >
                      <ProductOptionSwatch swatch={swatch} name={name} />
                    </Link>
                  );
                } else {
                  return (
                    <button
                      type="button"
                      className={optionClasses}
                      key={option.name + name}
                      disabled={!exists}
                      onClick={() => {
                        if (!selected) {
                          void navigate(`?${variantUriQuery}`, {
                            replace: true,
                            preventScrollReset: true,
                          });
                        }
                      }}
                    >
                      <ProductOptionSwatch swatch={swatch} name={name} />
                    </button>
                  );
                }
              })}
            </div>
          </div>
        );
      })}
      {/* Quantity selector (hidden when only one can be bought) */}
      {max > 1 && (
        <div>
          <label
            htmlFor="product-quantity"
            className="block font-heading text-xs text-vault-50 mb-3 font-semibold"
          >
            Quantity
          </label>
          <div className="inline-flex items-center bg-vault-900 border border-[#8F897D] rounded-full overflow-hidden">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              className="px-4 py-2 text-vault-50 hover:text-holo-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-lg"
            >
              −
            </button>
            <input
              id="product-quantity"
              type="number"
              min="1"
              max={max}
              value={quantity}
              onChange={(e) => {
                const n = parseInt(e.target.value, 10);
                if (!isNaN(n) && n >= 1 && n <= max) setQuantity(n);
              }}
              className="w-12 py-2 text-center bg-transparent border-x border-vault-700 text-vault-50 font-heading text-sm font-semibold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => setQuantity((q) => Math.min(max, q + 1))}
              disabled={quantity >= max}
              className="px-4 py-2 text-vault-50 hover:text-holo-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-lg"
            >
              +
            </button>
          </div>
          {quantity >= max && (
            <p className="mt-2 text-xs text-chrome-400">
              Only {max} available — that is the most you can add.
            </p>
          )}
        </div>
      )}

      {isPreOrder && (
        <div className="rounded-[4px] overflow-hidden border border-holo-200 bg-holo-50">
          <div className="px-4 py-2 bg-holo-100 border-b border-holo-200 flex items-center gap-2">
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4 text-holo-600"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm.75-13a.75.75 0 00-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 000-1.5h-3.25V5z"
                clipRule="evenodd"
              />
            </svg>
            <span className="font-heading text-xs text-holo-600 font-semibold">
              Pre-Order
            </span>
          </div>
          <div className="px-4 py-3 space-y-1">
            {expectedShipDate &&
              (() => {
                const d = new Date(expectedShipDate + 'T00:00:00');
                const month = d
                  .toLocaleDateString('en-US', {month: 'short'})
                  .toUpperCase();
                const day = d.getDate();
                const year = d.getFullYear();
                return (
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-[4px] bg-vault-900 border border-holo-200 flex flex-col items-center justify-center shrink-0">
                      <span className="text-holo-500 text-[10px] font-heading leading-none font-semibold">
                        {month}
                      </span>
                      <span className="text-vault-50 text-xl font-display font-bold leading-tight">
                        {day}
                      </span>
                      <span className="text-chrome-500 text-[9px] leading-none">
                        {year}
                      </span>
                    </div>
                    <div>
                      <p className="text-vault-50 text-sm font-semibold">
                        Japan Release Date
                      </p>
                      <p className="text-chrome-400 text-xs mt-0.5">
                        Ships after the Japanese release date
                      </p>
                    </div>
                  </div>
                );
              })()}
            {!expectedShipDate && (
              <p className="text-vault-50 text-sm">
                Ships as soon as released in Japan
              </p>
            )}
          </div>
        </div>
      )}

      {blockedReason && (
        <p className="text-sm font-semibold text-chrome-200" role="status">
          {blockedReason}
        </p>
      )}
      <AddToCartButton
        disabled={
          Boolean(blockedReason) ||
          !selectedVariant ||
          (!selectedVariant.availableForSale && !isPreOrder)
        }
        onClick={() => {
          open('cart');
        }}
        lines={
          selectedVariant
            ? [
                {
                  merchandiseId: selectedVariant.id,
                  quantity,
                  selectedVariant,
                },
              ]
            : []
        }
      >
        {isPreOrder
          ? 'Pre-order now'
          : selectedVariant?.availableForSale
            ? 'Add to cart'
            : 'Sold Out'}
      </AddToCartButton>
    </div>
  );
}

function ProductOptionSwatch({
  swatch,
  name,
}: {
  swatch?: Maybe<ProductOptionValueSwatch> | undefined;
  name: string;
}) {
  const image = swatch?.image?.previewImage?.url;
  const color = swatch?.color;

  if (!image && !color) return <>{name}</>;

  return (
    <div
      aria-label={name}
      className="w-6 h-6 rounded-full border border-vault-600"
      style={{backgroundColor: color || 'transparent'}}
    >
      {!!image && (
        <img src={image} alt={name} className="w-full h-full rounded-full" />
      )}
    </div>
  );
}
