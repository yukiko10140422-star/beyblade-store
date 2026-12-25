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
  afterShip,
  maxQuantity = 99,
  blockedReason,
  showOptions = true,
}: {
  productOptions: MappedProductOptions[];
  selectedVariant: ProductFragment['selectedOrFirstAvailableVariant'];
  isPreOrder?: boolean;
  expectedShipDate?: string;
  /** "about 18 days to the US (estimate)", when known for the buyer. */
  afterShip?: string | null;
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
    <div className="space-y-4">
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
      {isPreOrder && (
        <div className="rounded-[4px] overflow-hidden border border-holo-200 bg-holo-50">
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
                      <span className="text-holo-500 text-[12px] font-heading leading-none font-semibold">
                        {month}
                      </span>
                      <span className="text-vault-50 text-xl font-display font-bold leading-tight">
                        {day}
                      </span>
                      <span className="text-chrome-400 text-[12px] leading-none">
                        {year}
                      </span>
                    </div>
                    <div>
                      <p className="text-vault-50 text-sm font-semibold">
                        Japan Release Date
                      </p>
                      <p className="m-0 mt-0.5 text-[13px] text-chrome-300">
                        Pre-order: ships after the Japanese release.
                        {afterShip && ` After it ships: ${afterShip}.`}
                      </p>
                    </div>
                  </div>
                );
              })()}
            {!expectedShipDate && (
              <p className="m-0 text-sm text-vault-50">
                Pre-order: ships after the Japanese release.
                {afterShip && ` After it ships: ${afterShip}.`}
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
      {/* Quantity (hidden when only one can be bought) and the button: one row
          on wide screens, so the button is on the first screen (2026-12-26). */}
      <div className="flex flex-col gap-3 lg:flex-row">
        {max > 1 && (
          <div className="shrink-0">
            <label
              htmlFor="product-quantity"
              className="mb-2 block font-heading text-sm font-semibold text-vault-50 lg:sr-only"
            >
              Quantity
            </label>
            <div className="inline-flex h-[50px] items-center bg-vault-900 border border-[#8F897D] rounded-full overflow-hidden">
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
          </div>
        )}
        <div className="min-w-0 flex-1">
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
      </div>
      {max > 1 && quantity >= max && (
        <p className="m-0 text-[13px] text-chrome-400">
          Only {max} available. That is the most you can add.
        </p>
      )}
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
