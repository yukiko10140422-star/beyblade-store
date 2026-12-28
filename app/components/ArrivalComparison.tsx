import type {DeliveryEstimate} from '~/lib/delivery-estimate';
import {etaText, transitRange} from '~/lib/transit-window';

export function ArrivalComparison({
  estimate, preOrder, priorityDays,
}: {
  estimate: DeliveryEstimate;
  preOrder: boolean;
  priorityDays?: number | 'item' | null;
}) {
  const {countryCode, standard, express, handlingDays, emsTransitDays} = estimate;
  if (!countryCode || !estimate.shipsHere) return null;
  const handling = preOrder ? null : handlingDays;
  const air = standard && transitRange(countryCode, false, standard.transitDays);
  const ems = express && !express.isDhl ? transitRange(countryCode, true, emsTransitDays) : null;
  const now = new Date();
  const rows = [
    {name: 'Standard', value: etaText(handling, air, now)},
    {name: 'Express · EMS', value: etaText(handling, ems, now)},
    {name: 'Priority · EMS', value: !preOrder && typeof priorityDays === 'number' && handling != null && handling > priorityDays
      ? etaText(priorityDays, ems, now) : null},
  ].filter(({value}) => value);
  if (!rows.length) return null;
  return (
    <section data-arrival="product" className="rounded-[4px] border border-vault-700 bg-white px-3 py-3">
      <h3 className="m-0 text-[13px] font-semibold text-chrome-200">
        {handling == null ? 'Estimated transit after dispatch' : 'Estimated delivery'}
      </h3>
      <dl className="mb-0 mt-2 flex flex-col gap-2 text-[13px]">
        {rows.map(({name, value}) => (
          <div key={name} className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
            <dt className="text-chrome-300">{name}</dt>
            <dd suppressHydrationWarning className="m-0 font-semibold text-chrome-200">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mb-0 mt-2 text-[12px] leading-relaxed text-chrome-400">
        {preOrder ? 'Transit starts when your pre-order ships.' : handling == null
          ? 'Add processing time before dispatch.' : 'Includes processing time in Japan.'}
        {' '}Customs may take longer.
        {['US','CA','AU','NZ','HK','KR','SG','TW','CH','TH','SM','IS'].includes(countryCode) && (
          <span className="mt-1 block"><strong>DHL Express</strong> · Typically 1–3 business days after dispatch, where available. Check price at checkout.</span>
        )}
      </p>
    </section>
  );
}
