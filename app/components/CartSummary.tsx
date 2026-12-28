import {cartService} from '~/lib/cart-service';
import {useChineseShopping} from './SgShopping';
import {
  CART_CHECKOUT_NOTE,
  deliveryRows,
  cartReturns,
  cartShipping,
  codeProblem,
  discountRows,
  itemsTotal,
  type CartFactLine,
} from '~/lib/cart-facts';
import {isUsedLine} from '~/lib/cart-condition';
import {parseHandlingDays} from '~/lib/delivery-estimate';
import {preOrderText} from '~/lib/pre-order';
import {
  type CartCode,
  cartDutiesLine,
  expressRegionFor,
  PARTS_DISCOUNT,
  orderTotalAfterDiscounts,
  type CartCostLike,
  ukCartNotice,
  usDutyCartNotice,
} from '~/lib/shipping';
import type {CurrencyCode} from '@shopify/hydrogen/storefront-api-types';
import type {CartApiQueryFragment} from 'storefrontapi.generated';
import {useAside} from '~/components/Aside';
import type {CartLayout} from '~/components/CartMain';
import {CartForm, Money, type OptimisticCart} from '@shopify/hydrogen';
import {useEffect, useId, useRef, useState} from 'react';
import {Link, useFetcher, useRouteLoaderData} from 'react-router';

type CartSummaryProps = {
  cart: OptimisticCart<CartApiQueryFragment | null>;
  layout: CartLayout;
};

export function CartSummary({cart, layout}: CartSummaryProps) {
  const summaryId = useId();
  const discountsHeadingId = useId();
  const discountCodeInputId = useId();
  const giftCardHeadingId = useId();
  const giftCardInputId = useId();
  // Buyer country from the cookie / Oxygen geo (null = unknown).
  const root = useRouteLoaderData<{
    buyerCountry?: string | null;
    japanToday?: string;
  }>('root');
  const buyerCountry = root?.buyerCountry ?? null;
  // UK: checkout offers shipping only from £140 after discounts (2026-12-09).
  const ukNotice = ukCartNotice(buyerCountry, cart?.cost);
  const lines: CartFactLine[] = (cart?.lines?.nodes ?? [])
    .filter((l) => l.quantity > 0 && l.merchandise.requiresShipping !== false)
    .map(({merchandise: {product}}) => ({
      tags: product.tags,
      // Missing for a moment on a line that is still being added.
      handlingDays: parseHandlingDays(
        'handlingDays' in product ? product.handlingDays?.value : null,
      ),
      used: isUsedLine(product),
      ships:
        'expectedShipDate' in product
          ? preOrderText({
              releaseDate: product.expectedShipDate?.value,
              description: product.description,
              shipsBy: product.shipsBy?.value,
              today: root?.japanToday ?? '',
            }).ships
          : null,
    }));
  const shipping = cartShipping(
    buyerCountry,
    lines,
    expressRegionFor(buyerCountry)?.fromUsd ?? null,
    cart?.cost?.subtotalAmount,
  );
  const {close} = useAside();
  const discounts = discountRows(cart ?? null);
  const before = discounts.length
    ? itemsTotal((cart?.lines?.nodes ?? []).filter((l) => l.quantity > 0) as Parameters<typeof itemsTotal>[0])
    : null;
  // After every discount shown above it (order-level ones are not part of
  // Shopify's subtotalAmount).
  const subtotal = cart?.discountAllocations?.length
    ? orderTotalAfterDiscounts(cart.cost)
    : cart?.cost?.subtotalAmount;
  const service = cartService(buyerCountry, cart?.lines?.nodes ?? [], subtotal);
  const estimates = deliveryRows(buyerCountry, lines, service);
  if (service.dhlOnly) shipping.value = 'DHL Express only · typically 1–3 business days after dispatch · price at checkout';
  else if (service.heavy && !service.expressOnly)
    shipping.value = 'Japan Post EMS · see checkout';
  else if (service.meets) shipping.value = 'Free EMS via Airpacket at checkout';

  return (
    <div
      aria-labelledby={summaryId}
      className="border-t border-vault-700 pt-4 mt-4 space-y-4"
    >
      {before && (
        <div className="flex items-start justify-between gap-4 text-sm text-chrome-300">
          <span>Items before discounts</span>
          <span className="shrink-0">
            <Money
              as="span"
              data={before as {amount: string; currencyCode: CurrencyCode}}
            />
          </span>
        </div>
      )}
      {discounts.map((d) => (
        <div
          key={d.name}
          className="flex items-start justify-between gap-4 text-sm font-semibold text-holo-500"
        >
          <span>{discountName(d.name)}</span>
          <span className="shrink-0">
            &#8722;
            <Money
              as="span"
              data={d as {amount: string; currencyCode: CurrencyCode}}
            />
          </span>
        </div>
      ))}

      <div className="flex items-center justify-between">
        <span className="text-chrome-400 text-sm">Subtotal</span>
        <span className="text-vault-50 font-display text-2xl font-semibold">
          {subtotal?.amount ? (
            <Money
              data={subtotal as {amount: string; currencyCode: CurrencyCode}}
            />
          ) : (
            '-'
          )}
        </span>
      </div>

      {lines.length > 0 && <Fact label={shipping.label}>{shipping.value}</Fact>}
      <div aria-live="polite" data-arrival="cart" className="space-y-2">
        {estimates.map(({label, value}) => (
          <Fact key={label} label={label}>
            <span suppressHydrationWarning>{value}</span>
          </Fact>
        ))}
        {service.quantity > 0 && !service.dhlOnly && !service.heavy && (!service.restricted || service.expressOnly) &&
          ['US','CA','AU','NZ','HK','KR','SG','TW','CH','TH','SM','IS'].includes(buyerCountry ?? '') && (
          <Fact label="DHL Express">Typically 1–3 business days after dispatch if available. Priced separately at checkout.</Fact>
        )}
      </div>
      <Fact label="Duties">
        {/* US: by the cart after discounts (US_DUTY_LIMIT_USD). */}
        {cartDutiesLine(buyerCountry, cart?.cost, cart?.discountCodes)}
      </Fact>
      <Fact label="Returns">
        <Link
          to="/returns"
          onClick={() => layout === 'aside' && close()}
          className="underline underline-offset-2"
        >
          {cartReturns(lines)}
        </Link>
      </Fact>
      {ukNotice && (
        <p
          role="note"
          className="rounded-[4px] border border-vault-700 px-3 py-2 text-sm font-semibold text-chrome-200"
        >
          {ukNotice}
        </p>
      )}

      <CartDiscounts
        discountCodes={cart?.discountCodes}
        discountsHeadingId={discountsHeadingId}
        discountCodeInputId={discountCodeInputId}
      />
      <CartGiftCard
        giftCardCodes={cart?.appliedGiftCards}
        giftCardHeadingId={giftCardHeadingId}
        giftCardInputId={giftCardInputId}
      />
      {layout === 'page' && (
        <CartCheckoutActions
          checkoutUrl={cart?.checkoutUrl}
          cost={cart?.cost}
          codes={cart?.discountCodes}
        />
      )}
    </div>
  );
}

/** Shopify's long title of the parts offer, in the words used on the site. */
function discountName(name: string): string {
  return /^Beyblade X parts:/i.test(name)
    ? `${PARTS_DISCOUNT.percent}% set discount`
    : name;
}

function Fact({label, children}: {label: string; children: React.ReactNode}) {
  return (
    <div className="flex items-start justify-between gap-4 text-[13px]">
      <span className="shrink-0 text-chrome-400">{label}</span>
      <span className="text-right text-chrome-300">{children}</span>
    </div>
  );
}

export function CartCheckoutActions({
  checkoutUrl,
  cost,
  codes,
}: {
  checkoutUrl?: string;
  cost?: CartCostLike | null;
  codes?: readonly CartCode[] | null;
}) {
  const root = useRouteLoaderData<{buyerCountry?: string | null}>('root');
  const zh = useChineseShopping();
  if (!checkoutUrl) return null;
  const dutyNotice = usDutyCartNotice(root?.buyerCountry, cost, codes);
  return (
    <div>
      {dutyNotice && (
        <p
          role="note"
          className="mb-2 mt-0 rounded-[4px] border border-[#8F897D] bg-white px-3 py-2 text-center text-sm font-semibold text-chrome-200"
        >
          {dutyNotice}
        </p>
      )}
      <a
        href={checkoutUrl}
        target="_self"
        className="block w-full py-4 text-center rounded-[4px] font-heading font-semibold text-base bg-holo-500 hover:bg-holo-600 text-white transition-all duration-200"
      >
        {zh ? '安全结账' : 'Secure Checkout'} &rarr;
      </a>
      <p className="mb-0 mt-2 text-center text-[13px] text-chrome-400">
        {CART_CHECKOUT_NOTE}
      </p>
    </div>
  );
}

const inputClass =
  'flex-1 bg-vault-900 border border-[#8F897D] rounded-[4px] h-11 min-w-0 px-3 text-base text-vault-50 placeholder:text-chrome-500 focus:border-holo-500 focus:outline-none focus:ring-2 focus:ring-holo-500/30 transition-all';
const applyBtnClass =
  'h-11 text-sm font-heading font-semibold text-holo-500 hover:text-holo-600 px-4 border border-vault-700 hover:border-holo-300 rounded-[4px] transition-all';
const removeBtnClass =
  'flex h-11 items-center px-2 text-sm text-chrome-400 underline underline-offset-2 hover:text-danger-500 transition-colors';

function CartDiscounts({
  discountCodes,
  discountsHeadingId,
  discountCodeInputId,
}: {
  discountCodes?: CartApiQueryFragment['discountCodes'];
  discountsHeadingId: string;
  discountCodeInputId: string;
}) {
  const codes: string[] =
    discountCodes
      ?.filter((discount) => discount.applicable)
      ?.map(({code}) => code) || [];
  // Kept on the cart without taking anything off yet (a code for an item that
  // is not in the cart, for example).
  const waiting: string[] =
    discountCodes
      ?.filter((discount) => !discount.applicable)
      ?.map(({code}) => code) || [];
  // The answer to the code just typed.
  const fetcher = useFetcher<{
    warnings?: Array<{code?: string | null; message?: string | null}> | null;
  }>({key: DISCOUNT_FETCHER});
  const typed = useRef('');
  const warnings =
    fetcher.state === 'idle' ? (fetcher.data?.warnings ?? null) : null;
  const unknown =
    typed.current && warnings?.some((w) => w.code === 'DISCOUNT_NOT_FOUND')
      ? typed.current
      : null;
  const problems = [...(unknown ? [unknown] : []), ...waiting].map((code) =>
    codeProblem(code, warnings),
  );

  return (
    <section aria-label="Discounts">
      <dl hidden={!codes.length}>
        <div>
          <UpdateDiscountForm>
            <div
              className="flex items-center gap-2"
              role="group"
              aria-labelledby={discountsHeadingId}
            >
              <span className="text-xs text-chrome-300">
                <code className="bg-holo-50 border border-holo-200 px-2 py-0.5 rounded-[3px] text-holo-600 font-semibold">
                  {codes?.join(', ')}
                </code>
              </span>
              <button type="submit" className={removeBtnClass}>
                Remove
              </button>
            </div>
          </UpdateDiscountForm>
        </div>
      </dl>
      {waiting.length > 0 && codes.length === 0 && (
        <UpdateDiscountForm>
          <button type="submit" className={removeBtnClass}>
            Remove code {waiting.join(', ')}
          </button>
        </UpdateDiscountForm>
      )}
      <UpdateDiscountForm
        discountCodes={[...codes, ...waiting]}
        fetcherKey={DISCOUNT_FETCHER}
      >
        <div className="flex gap-2">
          <label htmlFor={discountCodeInputId} className="sr-only">
            Discount code
          </label>
          <input
            id={discountCodeInputId}
            type="text"
            name="discountCode"
            onChange={(e) => {
              typed.current = e.target.value;
            }}
            aria-describedby={`${discountCodeInputId}-note`}
            placeholder="Discount code"
            className={inputClass}
          />
          <button type="submit" className={applyBtnClass}>
            Apply
          </button>
        </div>
      </UpdateDiscountForm>
      <div id={`${discountCodeInputId}-note`} role="status" data-code-problem>
        {[...new Set(problems)].map((p) => (
          <p key={p} className="mb-0 mt-2 text-sm font-semibold text-chrome-200">
            {p}
          </p>
        ))}
      </div>
    </section>
  );
}

const DISCOUNT_FETCHER = 'discount-code';

function UpdateDiscountForm({
  discountCodes,
  fetcherKey,
  children,
}: {
  discountCodes?: string[];
  fetcherKey?: string;
  children: React.ReactNode;
}) {
  return (
    <CartForm
      fetcherKey={fetcherKey}
      route="/cart"
      action={CartForm.ACTIONS.DiscountCodesUpdate}
      inputs={{discountCodes: discountCodes || []}}
    >
      {children}
    </CartForm>
  );
}

function CartGiftCard({
  giftCardCodes,
  giftCardHeadingId,
  giftCardInputId,
}: {
  giftCardCodes: CartApiQueryFragment['appliedGiftCards'] | undefined;
  giftCardHeadingId: string;
  giftCardInputId: string;
}) {
  const giftCardCodeInput = useRef<HTMLInputElement>(null);
  const removeButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const previousCardIdsRef = useRef<string[]>([]);
  const giftCardAddFetcher = useFetcher({key: 'gift-card-add'});
  const [removedCardIndex, setRemovedCardIndex] = useState<number | null>(null);

  useEffect(() => {
    if (giftCardAddFetcher.data && giftCardCodeInput.current) {
      giftCardCodeInput.current.value = '';
    }
  }, [giftCardAddFetcher.data]);

  useEffect(() => {
    if (removedCardIndex !== null && giftCardCodes) {
      const focusTargetIndex = Math.min(
        removedCardIndex,
        giftCardCodes.length - 1,
      );
      const focusTargetCard = giftCardCodes[focusTargetIndex];
      const focusButton = focusTargetCard
        ? removeButtonRefs.current.get(focusTargetCard.id)
        : null;
      if (focusButton) focusButton.focus();
      else if (giftCardCodeInput.current) giftCardCodeInput.current.focus();
      setRemovedCardIndex(null);
    }
    previousCardIdsRef.current = giftCardCodes?.map((card) => card.id) || [];
  }, [giftCardCodes, removedCardIndex]);

  return (
    <section aria-label="Gift cards">
      {giftCardCodes && giftCardCodes.length > 0 && (
        <div className="space-y-2 mb-3">
          {giftCardCodes.map((giftCard) => (
            <RemoveGiftCardForm
              key={giftCard.id}
              giftCardId={giftCard.id}
              lastCharacters={giftCard.lastCharacters}
              onRemoveClick={() => {
                const index = previousCardIdsRef.current.indexOf(giftCard.id);
                if (index !== -1) setRemovedCardIndex(index);
              }}
              buttonRef={(el: HTMLButtonElement | null) => {
                if (el) removeButtonRefs.current.set(giftCard.id, el);
                else removeButtonRefs.current.delete(giftCard.id);
              }}
            >
              <div className="flex items-center gap-2">
                <code className="bg-vault-800 border border-vault-700 px-2 py-0.5 rounded-[3px] text-xs text-vault-50">
                  ***{giftCard.lastCharacters}
                </code>
                <span className="text-xs text-holo-500 font-semibold">
                  <Money data={giftCard.amountUsed} />
                </span>
              </div>
            </RemoveGiftCardForm>
          ))}
        </div>
      )}
      <AddGiftCardForm fetcherKey="gift-card-add">
        <div className="flex gap-2">
          <label htmlFor={giftCardInputId} className="sr-only">
            Gift card code
          </label>
          <input
            id={giftCardInputId}
            type="text"
            name="giftCardCode"
            placeholder="Gift card code"
            ref={giftCardCodeInput}
            className={inputClass}
          />
          <button
            type="submit"
            disabled={giftCardAddFetcher.state !== 'idle'}
            className={applyBtnClass}
          >
            Apply
          </button>
        </div>
      </AddGiftCardForm>
    </section>
  );
}

function AddGiftCardForm({
  fetcherKey,
  children,
}: {
  fetcherKey?: string;
  children: React.ReactNode;
}) {
  return (
    <CartForm
      fetcherKey={fetcherKey}
      route="/cart"
      action={CartForm.ACTIONS.GiftCardCodesAdd}
    >
      {children}
    </CartForm>
  );
}

function RemoveGiftCardForm({
  giftCardId,
  lastCharacters,
  children,
  onRemoveClick,
  buttonRef,
}: {
  giftCardId: string;
  lastCharacters: string;
  children: React.ReactNode;
  onRemoveClick?: () => void;
  buttonRef?: (el: HTMLButtonElement | null) => void;
}) {
  return (
    <CartForm
      route="/cart"
      action={CartForm.ACTIONS.GiftCardCodesRemove}
      inputs={{giftCardCodes: [giftCardId]}}
    >
      <div className="flex items-center justify-between">
        {children}
        <button
          type="submit"
          aria-label={`Remove gift card ending in ${lastCharacters}`}
          onClick={onRemoveClick}
          ref={buttonRef}
          className={removeBtnClass}
        >
          Remove
        </button>
      </div>
    </CartForm>
  );
}
