import {useRouteLoaderData} from 'react-router';
import {CampaignBarLink, useCampaignActive} from '~/components/Campaign';
import {
  bannerShippingLine,
  US_DUTY_BAR,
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
  const {subtotalThreshold} = EXPRESS_UPGRADE;
  // Only for a known country whose standard shipping is free at checkout
  // (the United Kingdom: on orders of £140+).
  const root = useRouteLoaderData('root') as
    | {buyerCountry?: string | null}
    | undefined;
  const freeLine = bannerShippingLine(root?.buyerCountry);
  const campaign = useCampaignActive();
  const facts = (
    <>
      {freeLine ?? 'Ships from Japan with tracking'}
      {/* US only (2026-12-08): other countries pay duties on delivery. */}
      {dutiesIncludedFor(root?.buyerCountry) && ` · ${US_DUTY_BAR}`}
      {EXPRESS_PROMO_LIVE && expressUpgradeFor(root?.buyerCountry) && (
        <a className="block underline underline-offset-2 lg:inline lg:ml-2" href="/shipping#ems-upgrade">
          Free EMS upgrade: {EXPRESS_UPGRADE.minItems}+ items and US${subtotalThreshold}+
        </a>
      )}
    </>
  );
  if (campaign) {
    return (
      <div className="xm-bar flex flex-col gap-0.5 bg-[#1B2230] px-4 py-2 text-center text-[13px] text-white lg:flex-row lg:flex-wrap lg:justify-center lg:gap-x-7">
        <span>{facts}</span>
        <CampaignBarLink />
      </div>
    );
  }
  return (
    <div className="bg-[#1B2230] px-4 py-2 text-center text-[13px] text-white">
      {facts}
    </div>
  );
}
