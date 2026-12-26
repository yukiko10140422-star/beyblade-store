import type {CartLineUpdateInput} from '@shopify/hydrogen/storefront-api-types';
import type {CartLayout, LineItemChildrenMap} from '~/components/CartMain';
import {CartForm, Image, Money, type OptimisticCartLine} from '@shopify/hydrogen';
import {useVariantUrl} from '~/lib/variants';
import {Link} from 'react-router';
import {ProductPrice} from './ProductPrice';
import {useAside} from './Aside';
import {isPreOrderLine, lineWas} from '~/lib/cart-facts';
import type {CartApiQueryFragment} from 'storefrontapi.generated';

export type CartLine = OptimisticCartLine<CartApiQueryFragment>;

export function CartLineItem({
  layout,
  line,
  childrenMap,
}: {
  layout: CartLayout;
  line: CartLine;
  childrenMap: LineItemChildrenMap;
}) {
  const {id, merchandise} = line;
  const {product, title, image, selectedOptions} = merchandise;
  const lineItemUrl = useVariantUrl(product.handle, selectedOptions);
  const {close} = useAside();
  const lineItemChildren = childrenMap[id];
  const was = lineWas(line?.cost);

  return (
    <li key={id} className="py-4">
      <div className="flex gap-4">
        {image && (
          <Link
            to={lineItemUrl}
            onClick={() => layout === 'aside' && close()}
            className="flex-shrink-0"
          >
            <Image
              alt={title}
              aspectRatio="1/1"
              data={image}
              height={80}
              loading="lazy"
              width={80}
              className="rounded-[4px] border border-vault-700 bg-vault-800"
            />
          </Link>
        )}

        <div className="flex-1 min-w-0">
          <Link
            prefetch="intent"
            to={lineItemUrl}
            onClick={() => layout === 'aside' && close()}
            className="text-sm text-vault-50 hover:text-holo-500 transition-colors font-medium line-clamp-2"
          >
            {product.title}
          </Link>

          {isPreOrderLine({tags: product.tags}) && (
            <span className="mt-1 inline-block rounded-[3px] border border-holo-200 bg-holo-50 px-2 py-0.5 text-[13px] font-semibold text-holo-600">
              Pre-order
            </span>
          )}

          {selectedOptions.some((o) => o.value !== 'Default Title') && (
            <div className="flex flex-wrap gap-1 mt-1">
              {selectedOptions
                .filter((o) => o.value !== 'Default Title')
                .map((option) => (
                  <span
                    key={option.name}
                    className="text-[13px] text-chrome-400"
                  >
                    {option.name}: {option.value}
                  </span>
                ))}
            </div>
          )}

          <div className="mt-2">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <ProductPrice price={line?.cost?.totalAmount} />
              {was && (
                <s className="text-sm text-chrome-400">
                  <span className="sr-only">Before discounts </span>
                  <Money as="span" data={was} />
                </s>
              )}
            </div>
          </div>

          <CartLineQuantity line={line} />
        </div>
      </div>

      {lineItemChildren && (
        <ul className="ml-20 mt-2 space-y-2 border-l border-vault-700 pl-4">
          {lineItemChildren.map((childLine) => (
            <CartLineItem
              childrenMap={childrenMap}
              key={childLine.id}
              line={childLine}
              layout={layout}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

function CartLineQuantity({line}: {line: CartLine}) {
  if (!line || typeof line?.quantity === 'undefined') return null;
  const {id: lineId, quantity, isOptimistic} = line;
  const prevQuantity = Number(Math.max(0, quantity - 1).toFixed(0));
  const nextQuantity = Number((quantity + 1).toFixed(0));

  return (
    <div className="flex items-center gap-3 mt-2">
      <div className="flex items-center border border-vault-600 rounded-[4px]">
        <CartLineUpdateButton lines={[{id: lineId, quantity: prevQuantity}]}>
          <button
            aria-label="Decrease quantity"
            disabled={quantity <= 1 || !!isOptimistic}
            name="decrease-quantity"
            value={prevQuantity}
            className="w-11 h-11 flex items-center justify-center text-vault-50 hover:text-holo-500 disabled:opacity-30 transition-colors"
          >
            &#8722;
          </button>
        </CartLineUpdateButton>
        <span className="w-8 text-center text-sm text-vault-50 font-heading font-semibold">
          {quantity}
        </span>
        <CartLineUpdateButton lines={[{id: lineId, quantity: nextQuantity}]}>
          <button
            aria-label="Increase quantity"
            name="increase-quantity"
            value={nextQuantity}
            disabled={!!isOptimistic}
            className="w-11 h-11 flex items-center justify-center text-vault-50 hover:text-holo-500 disabled:opacity-30 transition-colors"
          >
            &#43;
          </button>
        </CartLineUpdateButton>
      </div>
      <CartLineRemoveButton lineIds={[lineId]} disabled={!!isOptimistic} />
    </div>
  );
}

function CartLineRemoveButton({
  lineIds,
  disabled,
}: {
  lineIds: string[];
  disabled: boolean;
}) {
  return (
    <CartForm
      fetcherKey={getUpdateKey(lineIds)}
      route="/cart"
      action={CartForm.ACTIONS.LinesRemove}
      inputs={{lineIds}}
    >
      <button
        disabled={disabled}
        type="submit"
        className="flex h-11 items-center px-2 text-sm text-chrome-400 underline underline-offset-2 hover:text-danger-500 transition-colors disabled:opacity-30"
      >
        Remove
      </button>
    </CartForm>
  );
}

function CartLineUpdateButton({
  children,
  lines,
}: {
  children: React.ReactNode;
  lines: CartLineUpdateInput[];
}) {
  const lineIds = lines.map((line) => line.id);
  return (
    <CartForm
      fetcherKey={getUpdateKey(lineIds)}
      route="/cart"
      action={CartForm.ACTIONS.LinesUpdate}
      inputs={{lines}}
    >
      {children}
    </CartForm>
  );
}

function getUpdateKey(lineIds: string[]) {
  return [CartForm.ACTIONS.LinesUpdate, ...lineIds].join('-');
}
