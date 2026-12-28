import {Link} from 'react-router';
import type {Route} from './+types/faq';
import {InfoPage} from '~/components/InfoPage';
import {
  DUTIES_SUMMARY,
  DHL_EXPRESS_LABEL,
  EXPRESS_OPTIONS,
  EXPRESS_UPGRADE_LINE_ALL,
  STANDARD_COST_ROWS,
  UK_EXPRESS_LINE,
  WHERE_WE_SHIP_LINE,
  PRICE_AT_CHECKOUT,
  RETURNS,
  SHIPPING_METHODS,
  US_FAQ_ITEMS,
  expressFromText,
} from '~/lib/shipping';
import {articleHref} from '~/lib/article-guides';
import {CONTACT_EMAIL, CONTACT_PHONE, SITE} from '~/lib/site';
import {faqPageJsonLd} from '~/lib/structured-data';

/** Questions with plain-text answers (shown on the page and in FAQPage). */
const TEXT_ITEMS: ReadonlyArray<readonly [string, string]> = [
  // US shoppers first (owner 2026-12-26).
  ...US_FAQ_ITEMS,
  [
    'Where do orders ship from?',
    `From Kanagawa, Japan, with tracking: ${SHIPPING_METHODS.epacket.label} (standard; over 2 kg by EMS) or ${SHIPPING_METHODS.ems.label} (express). For eligible orders, checkout also offers ${DHL_EXPRESS_LABEL} at a separate price.`,
  ],
  ['Which countries do you ship to?', WHERE_WE_SHIP_LINE],
  ['Will I pay duties or import taxes on delivery?', DUTIES_SUMMARY],
  [
    'When will my order ship?',
    'Each product page shows when the item ships, when this is set for the item. With Express + priority handling, your order ships within 5 business days.',
  ],
  [
    'How much is standard shipping?',
    `${STANDARD_COST_ROWS.map(([where, cost]) => `${where}: ${cost}`).join(' ')} ${PRICE_AT_CHECKOUT}`,
  ],
  [
    'How much is Express?',
    `${SHIPPING_METHODS.ems.label}: ${expressFromText(EXPRESS_OPTIONS[0])}. DHL rates depend on the order and destination. DHL Express typically takes 1–3 business days after dispatch. Allow extra time for processing, customs and remote areas. The free EMS upgrade does not cover DHL. Express + priority handling costs US$${EXPRESS_OPTIONS[1].extraUsd} more and ships within ${EXPRESS_OPTIONS[1].handling} business days. ${UK_EXPRESS_LINE} ${PRICE_AT_CHECKOUT} ${EXPRESS_UPGRADE_LINE_ALL}`,
  ],
  ['Can I return an item?', RETURNS.summary],
  [
    'How do I contact you?',
    `Email ${CONTACT_EMAIL} or call ${CONTACT_PHONE.display}.`,
  ],
];

export const meta: Route.MetaFunction = () => [
  {title: `FAQ | ${SITE.name}`},
  {
    name: 'description',
    content: `Shipping, duties, returns and contact for ${SITE.name}.`,
  },
  {'script:ld+json': faqPageJsonLd(TEXT_ITEMS)},
];

/** Every answer is built from shipping.ts / site.ts (sourced facts only). */
export default function Faq() {
  const items: Array<[string, React.ReactNode]> = [
    ...TEXT_ITEMS.slice(0, -1).map(([q, a]): [string, React.ReactNode] => [
      q,
      a,
    ]),
    [
      'How do I contact you?',
      <span key="contact">
        Email{' '}
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="text-holo-500 hover:underline"
        >
          {CONTACT_EMAIL}
        </a>{' '}
        or call{' '}
        <a href={CONTACT_PHONE.href} className="text-holo-500 hover:underline">
          {CONTACT_PHONE.display}
        </a>
        .
      </span>,
    ],
  ];
  return (
    <InfoPage title="FAQ">
      <dl className="m-0 flex flex-col gap-6">
        {items.map(([q, a]) => (
          <div key={q}>
            <dt className="font-semibold text-chrome-200">{q}</dt>
            <dd className="m-0 mt-1">
              {a}
              {/* The page only: the FAQPage answers stay plain text. */}
              {q === US_FAQ_ITEMS[0][0] && (
                <>
                  {' '}
                  <Link
                    to={articleHref('how-to-buy-beyblade-x-from-japan')}
                    prefetch="intent"
                    className="text-holo-500 underline underline-offset-2"
                  >
                    How to buy Beyblade X from Japan
                  </Link>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </InfoPage>
  );
}
