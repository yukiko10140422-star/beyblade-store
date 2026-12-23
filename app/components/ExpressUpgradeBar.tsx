import {useRouteLoaderData} from 'react-router';
import {
  EXPRESS_PROMO_LIVE,
  EXPRESS_FREE_SCOPE,
  EXPRESS_UPGRADE,
  expressUpgradeFor,
} from '~/lib/shipping';

interface ExpressUpgradeBarProps {
  subtotal: number;
  currencyCode: string | undefined;
  quantity: number;
}

/**
 * Cart nudge for the free Express discount. Rendered only when
 * EXPRESS_PROMO_LIVE and the buyer's known country is one of the discount's
 * destinations (EXPRESS_FREE_COUNTRIES, 2026-12-09) — unknown or other
 * countries see nothing. The threshold is an order subtotal in USD (owner
 * 2026-12-09: US$150+, no item-count path); a cart in another currency sees
 * the rule without a progress bar (no conversion is guessed).
 */
export function ExpressUpgradeBar({
  subtotal,
  currencyCode,
  quantity,
}: ExpressUpgradeBarProps) {
  const root = useRouteLoaderData<{buyerCountry?: string | null}>('root');
  if (!EXPRESS_PROMO_LIVE || !expressUpgradeFor(root?.buyerCountry)) {
    return null;
  }
  const {subtotalThreshold} = EXPRESS_UPGRADE;
  const isUsd = currencyCode === EXPRESS_UPGRADE.currency;
  if (!isUsd || quantity < 1) {
    return (
      <div className="border-t border-vault-700 px-1 py-4">
        <p className="mb-0 text-center text-[13px] text-chrome-300">
          {`Free Express shipping on orders of US$${subtotalThreshold}+ (${EXPRESS_FREE_SCOPE}).`}
        </p>
      </div>
    );
  }
  const amountLeft = subtotalThreshold - subtotal;
  const qualified = amountLeft <= 0;
  const progress = Math.min((subtotal / subtotalThreshold) * 100, 100);

  return (
    <div className="border-t border-vault-700 px-1 py-4" aria-live="polite">
      <p className="mb-2 text-center text-[13px] text-chrome-300">
        {qualified
          ? 'Your order qualifies for free Express shipping (Japan Post EMS). It is applied at checkout.'
          : `Add US$${amountLeft.toFixed(2)} more for free Express shipping (${EXPRESS_FREE_SCOPE}).`}
      </p>
      {!qualified && (
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-vault-700"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          aria-label="Progress to free Express upgrade"
        >
          <div
            className="h-full rounded-full bg-holo-500"
            style={{width: `${progress}%`}}
          />
        </div>
      )}
    </div>
  );
}
