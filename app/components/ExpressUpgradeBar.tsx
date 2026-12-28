import {useRouteLoaderData} from 'react-router';
import {
  EXPRESS_PROMO_LIVE,
  EXPRESS_UPGRADE,
  expressUpgradeFor,
} from '~/lib/shipping';

interface ExpressUpgradeBarProps {
  subtotal: number;
  currencyCode: string | null | undefined;
  quantity: number;
  expressOnly?: boolean;
}

export function ExpressUpgradeBar({
  subtotal,
  currencyCode,
  quantity,
  expressOnly = false,
}: ExpressUpgradeBarProps) {
  const root = useRouteLoaderData<{buyerCountry?: string | null}>('root');
  const country = root?.buyerCountry;
  if (!EXPRESS_PROMO_LIVE || !expressUpgradeFor(country) || quantity < 1 ||
      (expressOnly && country === 'US')) return null;
  const {subtotalThreshold, minItems, currency} = EXPRESS_UPGRADE;
  const inUsd = currencyCode === currency && Number.isFinite(subtotal);
  const left = Math.max(0, minItems - quantity);
  const cents = inUsd ? Math.max(0, subtotalThreshold * 100 - Math.round(subtotal * 100)) : 0;
  const needs = [
    left > 0 ? left + (left === 1 ? ' more item' : ' more items') : '',
    cents > 0 ? 'US$' + (cents / 100).toFixed(2) + ' more' : '',
  ].filter(Boolean);
  const message = needs.length > 0
    ? 'Add ' + needs.join(' and ') + '.'
    : inUsd ? 'Your cart meets both requirements.' : 'We check the USD equivalent after discounts.';

  return (
    <div className="border-t border-vault-700 px-1 py-4 text-center text-[13px] text-chrome-300" aria-live="polite">
      <strong>Free EMS upgrade · {minItems}+ items and US${subtotalThreshold}+</strong>
      <p className="mt-1 mb-0">{message} Choose free standard shipping (Airpacket). We upgrade eligible orders at dispatch based on the final discounted subtotal. No need to pay for Express.</p>
    </div>
  );
}
