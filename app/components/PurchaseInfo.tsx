import {Suspense} from 'react';
import {Await, Link, useRouteLoaderData} from 'react-router';
import {CountryPicker} from '~/components/CountryPicker';
import {arrivalAround, type DeliveryEstimate} from '~/lib/delivery-estimate';
import {
  dutiesLinesFor,
  EXPRESS_OPTIONS,
  EXPRESS_PROMO_LIVE,
  EXPRESS_UPGRADE_LINE,
  expressUpgradeFor,
  WHERE_WE_SHIP_LINE,
  RETURNS,
  SHIPPING_METHODS,
  expressFromText,
  optionHandlingDays,
  type MoneyLike,
} from '~/lib/shipping';
import {EBAY_RECORD} from '~/lib/site';

/**
 * Stock line next to the price.
 * - item held in Japan (`shipping.in_hand`) with a known quantity:
 *   "Only 1 left" / "3 available"
 * - otherwise, purchasable: "Available" (no count)
 * - pre-order / sold out: nothing (the button says it)
 */
export function StockNote({
  quantity,
  available,
  isPreOrder,
  inHand,
}: {
  quantity: Promise<number | null>;
  available: boolean;
  isPreOrder: boolean;
  inHand: boolean;
}) {
  if (!available || isPreOrder) return null;
  const cls = 'text-sm font-semibold text-holo-500';
  return (
    <Suspense fallback={null}>
      <Await resolve={quantity} errorElement={null}>
        {(q) => {
          if (q == null || !inHand)
            return <span className={cls}>Available</span>;
          if (q <= 0) return null;
          return (
            <span className={cls}>
              {q === 1 ? 'Only 1 left' : `${q} available`}
            </span>
          );
        }}
      </Await>
    </Suspense>
  );
}

/**
 * One line of proof under Add to cart: the same team's eBay record, dated,
 * with a link to the feedback (#2569 item 3, 2026-12-09).
 */
export function EbayTrustLine() {
  const r = EBAY_RECORD;
  return (
    <p className="m-0 text-sm text-chrome-300">
      <b className="font-semibold text-chrome-200">
        {r.positive} positive feedback on eBay
      </b>{' '}
      ({r.positivePeriod}, feedback score {r.feedbackScore}, as of {r.asOf})
      — we sell there as {r.sellerName}.{' '}
      <a
        href={r.url}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold text-holo-500 hover:underline"
      >
        See our eBay feedback
      </a>
    </p>
  );
}

/**
 * Shipping rows under Add to cart. Every figure comes from
 * ~/lib/shipping (Japan Post's published tables) and the product's own
 * `shipping.handling_days`. Rows with unknown values are not rendered.
 */
/**
 * `preOrder`: the pre-order box above already gives the release date, so
 * the dispatch and delivery-date parts (counted from today) are left out;
 * cost, method, transit time and duties stay (#2569 item 2, 2026-12-09).
 */
export function DeliveryBox({
  estimate,
  price,
  preOrder = false,
}: {
  estimate: DeliveryEstimate;
  /** Price of the chosen variant (US duties depend on it). */
  price?: MoneyLike | null;
  preOrder?: boolean;
}) {
  const s = estimate.standard;
  if (!estimate.shipsHere) {
    return (
      <div className="flex flex-col gap-2 border-t border-vault-700 pt-3.5 text-sm">
        <UsOrdersRow line={estimate.usLine} />
        {/* Dispatch time does not depend on the country (same value as the JSON-LD handlingTime), 2026-12-23 A5 */}
        {!preOrder && estimate.handlingLabel && (
          <Row icon={<TruckIcon />}>
            <b className="font-semibold text-chrome-200">
              {estimate.handlingLabel}
            </b>{' '}
            from Japan, with tracking.
          </Row>
        )}
        <Row icon={<TruckIcon />}>
          <b className="font-semibold text-chrome-200">{WHERE_WE_SHIP_LINE}</b>
        </Row>
        <Row icon={<TruckIcon />}>
          <ShipToPicker />
        </Row>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2 border-t border-vault-700 pt-3.5 text-sm">
      <UsOrdersRow line={estimate.usLine} />
      {!preOrder && estimate.handlingLabel && (
        <Row icon={<TruckIcon />}>
          <b className="font-semibold text-chrome-200">
            {estimate.handlingLabel}
          </b>{' '}
          from Japan, with tracking.
        </Row>
      )}
      {/* One line for the standard way; the rest opens below (2026-12-26). */}
      {(estimate.standardLine || s) && (
        <Row icon={<CalendarIcon />}>
          <b className="font-semibold text-chrome-200">
            {estimate.standardLine?.headline ??
              `Standard shipping to ${estimate.destination}`}
            .
          </b>
          {preOrder
            ? s?.transitDays != null &&
              ` About ${s.transitDays} days after it ships (estimate).`
            : s?.around && ` Estimated delivery: ${s.around}.`}
        </Row>
      )}
      <DutiesRow price={price} />
      <details className="group rounded-[4px] border border-vault-700 bg-white">
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 px-3 text-sm font-semibold text-holo-500 [&::-webkit-details-marker]:hidden">
          Express, other countries and shipping details
          <span aria-hidden="true" className="transition-transform group-open:rotate-180">
            &#9662;
          </span>
        </summary>
        <div className="flex flex-col gap-2 px-3 pb-3 pt-1">
          {estimate.standardLine && (
            <Row icon={<TruckIcon />}>
              {estimate.standardLine.headline} {estimate.standardLine.detail}
            </Row>
          )}
          <Row icon={<TruckIcon />}>
            <ShipToPicker />
          </Row>
          {s && (
            <Row icon={<CalendarIcon />}>
              <span>
                Standard: {s.methodLabel}
                {s.transitDays != null && (
                  <>
                    {' '}
                    — about {s.transitDays} days to {estimate.destination} after
                    dispatch (Japan Post standard)
                  </>
                )}
                .
                {!preOrder && s.around && (
                  <>
                    {' '}
                    Estimated delivery:{' '}
                    <b className="font-semibold text-chrome-200">{s.around}</b>.
                  </>
                )}
              </span>
            </Row>
          )}
          {EXPRESS_OPTIONS.length > 0 && (
            <ul className="m-0 flex list-none flex-col gap-1 p-0 pl-[30px]">
              {EXPRESS_OPTIONS.filter(
                // Priority handling is packed within its own days: named only when
                // that is sooner than this item ships anyway.
                (o) =>
                  o.handling === 'item' ||
                  (!preOrder &&
                    estimate.handlingDays != null &&
                    estimate.handlingDays > o.handling),
              ).map((o) => {
                const days = preOrder
                  ? null
                  : optionHandlingDays(o, estimate.handlingDays);
                const around = preOrder
                  ? null
                  : arrivalAround(days, estimate.emsTransitDays);
                const carrier =
                  estimate.express?.carrierLabel ?? SHIPPING_METHODS.ems.label;
                return (
                  <li key={o.label}>
                    <b className="font-semibold text-chrome-200">{o.label}</b> (
                    {carrier}):{' '}
                    {expressFromText(
                      o,
                      estimate.express ? estimate.countryCode : null,
                    )}
                    {estimate.express
                      ? ` to ${estimate.destination}`
                      : ', depending on destination'}
                    {days != null &&
                      (o.handling === 'item'
                        ? `, ships within ${days} business days`
                        : `, ships within ${days} business days instead of ${estimate.handlingDays}`)}
                    {around ? `, estimated delivery ${around}` : ''}.
                  </li>
                );
              })}
              <li className="text-chrome-400">
                Exact price at checkout (depends on destination and parcel weight).
              </li>
              <ExpressUpgradeNote />
            </ul>
          )}
          <Row icon={<ReturnIcon />}>
            <span>
              Shipping options and costs for your country are shown at checkout,
              before you pay.{' '}
              <Link to="/shipping" className="text-holo-500 hover:underline">
                Shipping
              </Link>
            </span>
          </Row>
        </div>
      </details>
    </div>
  );
}

/** US terms, first in the box, when the visitor's country is not settled. */
function UsOrdersRow({line}: {line?: string | null}) {
  if (!line) return null;
  return (
    <Row icon={<TruckIcon />}>
      <b className="font-semibold text-chrome-200">{line}</b>
    </Row>
  );
}

/**
 * Random-assortment disclosure, shown above Add to cart (tag
 * `random-assortment`): the buyer cannot choose which design they get.
 */
export function RandomNote() {
  return (
    <p className="m-0 rounded-[4px] border border-vault-700 bg-white px-3 py-2 text-[13px] text-chrome-300">
      <b className="font-semibold text-chrome-200">Random assortment.</b> You
      cannot choose which design you receive.
    </p>
  );
}

/** Returns line — only for factory-sealed items (decided in the brief). */
export function ReturnsNote() {
  return (
    <p className="m-0 text-[13px] text-chrome-400">
      {RETURNS.summary}{' '}
      <Link to="/returns" className="text-holo-500 hover:underline">
        Returns
      </Link>
    </p>
  );
}

function Row({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-2.5">
      <span className="mt-0.5 shrink-0 text-chrome-200">{icon}</span>
      <span>{children}</span>
    </div>
  );
}

const svg = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  'aria-hidden': true,
} as const;

function TruckIcon() {
  return (
    <svg {...svg}>
      <path d="M3 7h11v9H3z" />
      <path d="M14 10h4l3 3v3h-7" />
      <circle cx="7" cy="18" r="1.6" />
      <circle cx="17" cy="18" r="1.6" />
    </svg>
  );
}
function CalendarIcon() {
  return (
    <svg {...svg}>
      <rect x="3" y="5" width="18" height="16" rx="1" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  );
}
function ReturnIcon() {
  return (
    <svg {...svg}>
      <path d="M4 12a8 8 0 1 0 3-6.2" />
      <path d="M4 4v4h4" />
    </svg>
  );
}

/**
 * Who pays import duties, for the buyer's own country (cookie / Oxygen geo,
 * not the US price fallback). Unknown country → nothing is claimed.
 */
function DutiesRow({price}: {price?: MoneyLike | null}) {
  const root = useRouteLoaderData<{buyerCountry?: string | null}>('root');
  const lines = dutiesLinesFor(root?.buyerCountry, price);
  if (!lines) return null;
  const [first, ...rest] = lines;
  return (
    <Row icon={<ReturnIcon />}>
      <span>
        <b className="font-semibold text-chrome-200">{first}</b>
        {rest.map((l) => ` ${l}`).join('')}
      </span>
    </Row>
  );
}

/**
 * Free Express upgrade — only for a known country where the automatic
 * discounts apply (EXPRESS_FREE_COUNTRIES, 2026-12-09).
 */
function ExpressUpgradeNote() {
  const root = useRouteLoaderData<{buyerCountry?: string | null}>('root');
  if (!EXPRESS_PROMO_LIVE || !expressUpgradeFor(root?.buyerCountry)) {
    return null;
  }
  return <li className="text-chrome-400">{EXPRESS_UPGRADE_LINE}</li>;
}

/** "Ship to: <flag> Canada (change)" under the shipping lines (owner request 2026-11-26). */
function ShipToPicker() {
  const root = useRouteLoaderData<{buyerCountry?: string | null}>('root');
  return (
    <CountryPicker
      variant="inline"
      initialCountry={root?.buyerCountry ?? null}
    />
  );
}
