import pegasus from '~/assets/aero-pegasus.webp';
import {SearchIcon} from '~/components/icons';
import {type ShelfCounts, visibleShelves} from '~/lib/shelf-counts';
import {Await, Form, Link, useRouteLoaderData} from 'react-router';
import {Suspense, useState} from 'react';
import clsx from 'clsx';
import type {ProductItemFragment} from 'storefrontapi.generated';
import {ProductCard} from '~/components/ProductCard';
import {US_DUTY_RULE} from '~/lib/shipping';
import {COMPANY, EBAY_RECORD} from '~/lib/site';

const WRAP = 'mx-auto max-w-[1200px] px-4 md:px-10';

const shortcuts: [string, string][] = [
  ['starters', 'Starters'],
  ['single-beys', 'Singles'],
  ['boosters', 'Boosters'],
  ['parts-accessories', 'Parts'],
  ['rare-exclusive', 'Limited'],
  ['launchers-accessories', 'Launchers'],
  ['stadiums', 'Stadiums'],
  ['pre-order', 'Pre-orders'],
];

export function HomeHero() {
  const root = useRouteLoaderData<{shelfCounts?: ShelfCounts | null; partsReady?: boolean}>('root');
  const available = new Set<string>(visibleShelves(root?.shelfCounts).map((s) => s.handle));
  return (
    <div className="sv-intro">
      <Form method="get" action="/search" role="search" className="sv-lookup">
        <input type="search" name="q" placeholder="Search by name or model" aria-label="Search the store" required />
        <button type="submit" aria-label="Submit search"><SearchIcon className="h-5 w-5" /></button>
      </Form>
      <section className="sv-stage" aria-labelledby="sv-title">
        <div className="sv-copy">
          <p className="sv-kicker">Takara Tomy</p>
          <h1 id="sv-title">Beyblade <span>X</span></h1>
          <p className="sv-origin">Direct from Japan</p>
          <div className="sv-actions">
            <Link to="/collections/all-beyblades">Shop all <span aria-hidden="true">→</span></Link>
            {root?.partsReady && <Link to="/build-your-beyblade">Build your own</Link>}
          </div>
        </div>
        <div className="sv-orbit">
          <svg viewBox="0 0 400 400" aria-hidden="true" fill="none" stroke="currentColor">
            <circle cx="200" cy="200" r="191" strokeDasharray="1 7" strokeWidth="7" />
            <circle cx="200" cy="200" r="177" />
            <circle cx="200" cy="200" r="177" stroke="#85e7ff" strokeWidth="3" strokeDasharray="68 230 164 270" />
            <circle cx="200" cy="200" r="152" strokeWidth="16" opacity=".22" />
          </svg>
          <img src={pegasus} width="780" height="780" fetchPriority="high" alt="Aero Pegasus 3-70A, 3D illustration" />
        </div>
      </section>
      <nav className="sv-shortcuts" aria-label="Shop by category">
        {shortcuts.filter(([handle]) => available.has(handle)).map(([handle, label]) => (
          <Link key={handle} to={'/collections/' + handle}>
            <span aria-hidden="true" className="spin-art" data-art={handle} />
            {label}
          </Link>
        ))}
        <a href="#shop-categories"><span className="sv-more" aria-hidden="true">•••</span>View all</a>
      </nav>
    </div>
  );
}

/** Full catalog index, including shelves outside the quick links. */
export function CategoryTiles({
  title = 'Shop by category',
  as: Heading = 'h2',
}: {
  title?: string;
  as?: 'h1' | 'h2';
}) {
  const root = useRouteLoaderData('root') as
    | {shelfCounts?: ShelfCounts | null}
    | undefined;
  const shelves = visibleShelves(root?.shelfCounts);
  return (
    <section id="shop-categories" className={clsx(WRAP, 'sv-categories pb-10 pt-2')}>
      <Heading className="mb-4 mt-0 text-base font-bold text-chrome-200 md:text-[22px]">
        {title}
      </Heading>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-4">
        {shelves.map((s) => (
          <Link
            key={s.handle}
            to={`/collections/${s.handle}`}
            prefetch="intent"
            className={clsx(
              'sv-cat',
              s.wide && 'md:col-span-2',
            )}
          >
            <span
              className={clsx(
                'font-bold text-chrome-200',
                s.wide ? 'text-sm md:text-lg' : 'text-sm md:text-base',
              )}
            >
              <span aria-hidden="true" className="spin-art" data-art={s.handle} />
              {s.title}
            </span>
            <span className="sv-desc">
              {s.description}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Product grid; hidden when there are no products. */
export function ProductGridSection({
  title,
  products,
  viewAllHref,
}: {
  title: string;
  products: Promise<ProductItemFragment[] | null>;
  viewAllHref?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Suspense fallback={null}>
      <Await resolve={products} errorElement={null}>
        {(nodes) => {
          if (!nodes || nodes.length === 0) return null;
          return (
            <section className={clsx(WRAP, 'sv-row pb-9 pt-1')}>
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="m-0 text-base font-bold text-chrome-200 md:text-[22px]">
                  {title}
                </h2>
                {viewAllHref ? (
                  <Link
                    to={viewAllHref}
                    prefetch="intent"
                    className="text-sm font-semibold text-holo-500 hover:text-holo-600 hover:underline"
                  >
                    View all
                  </Link>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-4">
                {(expanded ? nodes : nodes.slice(0, 4)).map((product, i) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    loading={i < 4 ? 'eager' : 'lazy'}
                  />
                ))}
              </div>
              {nodes.length > 4 && (
                <button className="sv-expand" type="button" aria-expanded={expanded}
                  onClick={() => setExpanded(!expanded)}>
                  {expanded ? 'Show fewer' : 'Show more'} {title.toLowerCase()}
                  <span aria-hidden="true">{expanded ? '−' : '+'}</span>
                </button>
              )}
            </section>
          );
        }}
      </Await>
    </Suspense>
  );
}

/** eBay record of the same team, with the date the numbers were read. */
export function EbayRecord() {
  const r = EBAY_RECORD;
  return (
    <section className={clsx(WRAP, 'pb-7')}>
      <div className="flex flex-col gap-4 rounded-[4px] border border-vault-700 bg-white px-[22px] py-[18px] md:flex-row md:items-center md:gap-9">
        <div className="flex flex-col gap-0.5">
          <span className="font-bold text-chrome-200">Our record on eBay</span>
          <span className="text-[12.5px] text-chrome-400">
            We also sell on eBay as {r.sellerName}. As of {r.asOf}.
          </span>
        </div>
        <dl className="m-0 grid grid-cols-2 gap-4 md:flex md:gap-9">
          <Stat value={r.feedbackScore} label="feedback score" />
          <Stat value={r.positive} label={`positive, ${r.positivePeriod}`} />
        </dl>
        <div className="hidden flex-1 md:block" />
        <a
          href={r.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-semibold text-holo-500 hover:text-holo-600 hover:underline"
        >
          See our eBay feedback
        </a>
      </div>
    </section>
  );
}

function Stat({value, label}: {value: string; label: string}) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-[13px] text-chrome-400">{label}</dt>
      <dd className="m-0 text-2xl font-bold text-chrome-200">{value}</dd>
    </div>
  );
}

/** Four facts, each with the page that explains it. */
export function FactsBand() {
  const facts = [
    {
      title: 'Japanese versions',
      body: 'Japanese releases, with the model number on the product page when it has one.',
    },
    {
      title: 'Ships from Japan',
      body: `Japan Post International Airpacket or EMS, with tracking. ${US_DUTY_RULE} For other countries, see who pays import duties and taxes.`,
      to: '/shipping',
      link: 'Shipping',
    },
    {
      title: 'Dispatch time',
      body: 'Pre-orders show the release date.',
      to: '/shipping',
      link: 'How ordering from Japan works',
    },
    {
      title: 'Run by XON, Yokohama',
      body: `Corporate number ${COMPANY.corporateNumber}.`,
      to: '/about',
      link: 'About us',
    },
  ];
  return (
    <section className="border-y border-vault-700 bg-vault-800">
      <div
        className={clsx(
          WRAP,
          'grid grid-cols-1 gap-5 py-7 sm:grid-cols-2 md:grid-cols-4 md:gap-6',
        )}
      >
        {facts.map((f) => (
          <div key={f.title} className="flex flex-col gap-1">
            <span className="font-semibold text-chrome-200">{f.title}</span>
            <span className="text-sm">{f.body}</span>
            {f.to && (
              <Link
                to={f.to}
                prefetch="intent"
                className="text-[13px] text-holo-500 hover:text-holo-600 hover:underline"
              >
                {f.link}
              </Link>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
