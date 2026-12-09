import {useRouteLoaderData} from 'react-router';
import {
  bannerShippingLine,
  dutiesIncludedFor,
  EXPRESS_PROMO_LIVE,
  EXPRESS_UPGRADE,
  expressUpgradeFor,
} from '~/lib/shipping';

/**
 * One static line of facts that hold for every product (no rotation).
 * The Express offer is added only when EXPRESS_PROMO_LIVE (shipping.ts) and
 * only for a known country where the discount applies (2026-12-09).
 */
export function AnnouncementBar() {
  const {subtotalThreshold, quantityThreshold, maxShippingValue} =
    EXPRESS_UPGRADE;
  // Only for a known country whose standard shipping is free at checkout
  // (the United Kingdom: on orders of £140+).
  const root = useRouteLoaderData('root') as
    | {buyerCountry?: string | null}
    | undefined;
  const freeLine = bannerShippingLine(root?.buyerCountry);
  return (
    <div className="bg-[#1B2230] px-4 py-2 text-center text-[13px] text-white">
      {freeLine ?? 'Ships from Japan with tracking'}
      {/* US only (2026-12-08): other countries pay duties on delivery. */}
      {dutiesIncludedFor(root?.buyerCountry) && ' · Duties included'}
      {EXPRESS_PROMO_LIVE && expressUpgradeFor(root?.buyerCountry) && (
        <span className="hidden md:inline">
          {' '}
          · Free Express upgrade on US${subtotalThreshold}+ or{' '}
          {quantityThreshold}+ items (shipping rates up to US${maxShippingValue}
          )
        </span>
      )}
    </div>
  );
}
