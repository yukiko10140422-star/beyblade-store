import {daySpan, transitRange} from '~/lib/transit-window';
import {Link} from 'react-router';
import type {Route} from './+types/shipping';
import {FactTable, InfoPage} from '~/components/InfoPage';
import {
  DUTIES,
  DUTIES_DO_NOT_SHIP,
  LOW_TAX_THRESHOLDS,
  RECIPIENT_PAYS_NOTES,
  UAE_NOTE,
  US_DUTY_RULE,
  US_SHIPPING_LINE,
  WHOLESALE_LINES,
  DHL_EXPRESS_LABEL,
  EXPRESS_OPTIONS,
  EXPRESS_PROMO_LIVE,
  EXPRESS_REGIONS,
  EXPRESS_UPGRADE_LINE_ALL,
  JAPAN_POST_DAYS,
  SHIP_TO_COUNTRIES,
  STANDARD_COST_ROWS,
  UK_EXPRESS_LINE,
  regionExpressText,
  WHERE_WE_SHIP_LINE,
  PRICE_AT_CHECKOUT,
  SHIPPING_METHODS,
  expressCarrierLabel,
  expressFromText,
} from '~/lib/shipping';
import {articleHref} from '~/lib/article-guides';
import {CONTACT_EMAIL, SITE} from '~/lib/site';

export const meta: Route.MetaFunction = () => [
  {title: `Shipping, Duties & Taxes | ${SITE.name}`},
  {
    name: 'description',
    content:
      'Orders ship from Japan with tracking, by Japan Post International Airpacket or EMS or DHL Express for eligible orders. Who pays import duties and taxes, by country.',
  },
];

const SOURCE_EMS =
  'https://www.post.japanpost.jp/send/oversea/date/ems/minamikanto.html';
const SOURCE_AIR =
  'https://www.post.japanpost.jp/send/oversea/date/normal/minamikanto.html';

export default function Shipping() {
  // Only places we ship to (Norway and Macau are in the table, not in the list).
  const rows = Object.entries(JAPAN_POST_DAYS).filter(([code]) =>
    SHIP_TO_COUNTRIES.has(code),
  );
  return (
    <InfoPage
      title="Shipping, Duties & Taxes"
      intro="We ship from Kanagawa, Japan, with tracking. Enter your address at checkout to see available services and prices."
    >
      <section>
        <h2>United States</h2>
        <p>{US_SHIPPING_LINE}</p>
      </section>

      <section>
        <h2>Methods</h2>
        <FactTable
          rows={[
            [
              'Standard',
              `${SHIPPING_METHODS.epacket.label}; parcels over 2 kg go by ${SHIPPING_METHODS.ems.label}.`,
            ],
            [
              'Express',
              `${SHIPPING_METHODS.ems.label}. For eligible orders, ${DHL_EXPRESS_LABEL} is priced separately at checkout. DHL Express typically takes 1–3 business days after dispatch. Allow extra time for processing, customs and remote areas. The free EMS upgrade does not cover DHL.`,
            ],
            ['Cost', PRICE_AT_CHECKOUT],
            ['Where we ship', WHERE_WE_SHIP_LINE],
            ['Duties', DUTIES.lineAll],
          ]}
        />
      </section>

      <section>
        <h2>Standard shipping cost</h2>
        {/* Checkout rates re-read 2026-12-09 (shipping.ts STANDARD_RATES_USD). */}
        <FactTable rows={STANDARD_COST_ROWS} />
        <p className="mt-3">{PRICE_AT_CHECKOUT}</p>
      </section>

      <section>
        <h2>Express options</h2>
        <FactTable
          rows={EXPRESS_OPTIONS.map(
            (o) =>
              [
                o.label,
                `${expressFromText(o)}${o.extraUsd ? ` (the Express price + US$${o.extraUsd})` : ''}. ${
                  o.handling === 'item'
                    ? 'Ships within the dispatch time shown on the product page.'
                    : `Your order ships within ${o.handling} business days.`
                }`,
              ] as const,
          )}
        />
        {UK_EXPRESS_LINE && <p className="mt-3">{UK_EXPRESS_LINE}</p>}
        <p className="mt-3">
          Lowest Express price for each destination (the price depends on
          parcel weight). {PRICE_AT_CHECKOUT}
        </p>
        <FactTable
          rows={EXPRESS_REGIONS.map(
            (r) =>
              [
                r.region,
                `${regionExpressText(r)} · ${expressCarrierLabel(r.carrier)}`,
              ] as const,
          )}
        />
        {EXPRESS_PROMO_LIVE && (
          <p className="mt-3 scroll-mt-32" id="ems-upgrade">{EXPRESS_UPGRADE_LINE_ALL}</p>
        )}
      </section>

      <section id="duties">
        <h2>Who pays import duties and taxes</h2>
        <h3 className="mb-2 mt-4 text-base font-semibold text-chrome-200">United States</h3>
        {/* Owner 2026-12-26: included under US_DUTY_LIMIT_USD only. */}
        <p>
          {US_DUTY_RULE} The amount is your order after discounts, without
          shipping. When duties are included, we pay them, so the carrier does
          not collect them from you on delivery.
        </p>
        <p>
          More in our guide:{' '}
          <Link
            to={articleHref('how-to-buy-beyblade-x-from-japan')}
            prefetch="intent"
            className="text-holo-500 underline underline-offset-2"
          >
            How to buy Beyblade X from Japan
          </Link>
        </p>
        <h3 className="mb-2 mt-4 text-base font-semibold text-chrome-200">U.S. territories and freely associated states</h3>
        <p>
          Puerto Rico: same as the United States. Guam, the U.S. Virgin Islands, American Samoa,
          the Northern Mariana Islands, Micronesia, the Marshall Islands and
          Palau have their own customs, so local import taxes or fees may be
          charged on delivery. These are paid by the recipient.
        </p>
        <h3 className="mb-2 mt-4 text-base font-semibold text-chrome-200">United Kingdom</h3>
        <ul className="m-0 mb-2 flex list-disc flex-col gap-1 pl-5">
          <li>
            Minimum order: <b>£140</b>, order total after discounts (UK VAT
            rules for orders of £135 or less). Below £140, checkout shows no
            shipping options.
          </li>
          <li>
            Import VAT (20%) and the carrier’s handling fee are paid by the
            recipient on delivery (for example Royal Mail £8, Parcelforce £12).
          </li>
          <li>
            Goods made in Japan qualify for 0% customs duty under the UK–Japan
            trade agreement. We include the origin statement on the invoice.
          </li>
        </ul>
        <h3 className="mb-2 mt-4 text-base font-semibold text-chrome-200">
          Usually no import tax on delivery for orders up to the amount below
        </h3>
        <p>{DUTIES.aboveThreshold}</p>
        <ul className="m-0 mb-2 flex list-disc flex-col gap-1 pl-5">
          {[...new Set(Object.values(LOW_TAX_THRESHOLDS))].map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        <h3 className="mb-2 mt-4 text-base font-semibold text-chrome-200">All other countries</h3>
        <p>
          Import duties, taxes and carrier fees are <b>not included</b> in our
          prices and are paid by the recipient on delivery.
        </p>
        <ul className="m-0 mb-2 flex list-disc flex-col gap-1 pl-5">
          {Object.values(RECIPIENT_PAYS_NOTES).map((l) => (
            <li key={l}>{l}</li>
          ))}
          <li>{UAE_NOTE}</li>
        </ul>
        <p className="mt-3">{DUTIES.refused}</p>
      </section>

      <section>
        <h2>Countries we do not ship to</h2>
        <p>
          Countries where Japan Post service is suspended or imports are
          blocked. We also do not ship to countries under sanctions.
        </p>
        <ul className="m-0 mb-2 flex list-disc flex-col gap-1 pl-5">
          {DUTIES_DO_NOT_SHIP.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Wholesale discount (10+ pieces)</h2>
        <ul className="m-0 mb-2 flex list-disc flex-col gap-1 pl-5">
          {WHOLESALE_LINES.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </section>

      <section>
        <h2>When your order ships</h2>
        <p>
          Product pages show when the item ships if this is set for the item
          (for example, “Ships within 3 business days”). Business days are
          Monday to Friday, Japan time.
        </p>
      </section>

      <section>
        <h2>Delivery time after dispatch</h2>
        <p>
          Estimated calendar days after dispatch from Kanagawa. Add the processing time shown on each product page.
          Dates can vary with customs, destination and local delivery. A dash means no reliable estimate.
        </p>
        <div className="overflow-x-auto rounded-[4px] border border-vault-700 bg-white">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-vault-700 text-left">
                <th className="px-4 py-2 font-semibold text-chrome-200">
                  Destination
                </th>
                <th className="px-4 py-2 font-semibold text-chrome-200">
                  Airpacket (days)
                </th>
                <th className="px-4 py-2 font-semibold text-chrome-200">
                  EMS (days)
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([code, r]) => (
                <tr
                  key={code}
                  className="border-b border-vault-700 last:border-b-0"
                >
                  <td className="px-4 py-2">
                    {r.name
                      .replace(/^the /, '')
                      .replace(/^./, (c) => c.toUpperCase())}
                  </td>
                  <td className="px-4 py-2">{transitLabel(code, false, r.air)}</td>
                  <td className="px-4 py-2">{transitLabel(code, true, r.ems)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[13px] text-chrome-400">
          Japan Post delivery tables (
          <a href={SOURCE_AIR} className="text-holo-500 hover:underline">
            airmail
          </a>
          ,{' '}
          <a href={SOURCE_EMS} className="text-holo-500 hover:underline">
            EMS
          </a>
          ) and the{' '}
          <a href="https://www.post.japanpost.jp/cgi-charge/" className="text-holo-500 hover:underline">regional calculator</a>.
          US EMS estimates use past deliveries from Japan. Estimates are not guaranteed.
        </p>
      </section>

      <section>
        <h2>Tracking</h2>
        <p>
          Both methods are tracked. You receive a shipping confirmation e-mail
          with the tracking number when your order ships. Questions:{' '}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="text-holo-500 hover:underline"
          >
            {CONTACT_EMAIL}
          </a>
        </p>
      </section>
    </InfoPage>
  );
}

function transitLabel(code: string, ems: boolean, days: number | null) {
  const range = transitRange(code, ems, days);
  return range ? daySpan(range) : '–';
}
