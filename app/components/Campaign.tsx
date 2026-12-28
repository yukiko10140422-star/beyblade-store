import {Suspense, useEffect, useState} from 'react';
import {Await, Link, useLocation, useRouteLoaderData} from 'react-router';
import {CartForm} from '@shopify/hydrogen';
import type {
  CartApiQueryFragment,
  ProductItemFragment,
} from 'storefrontapi.generated';
import {ProductCard} from '~/components/ProductCard';
import {CAMPAIGN} from '~/lib/campaign';
import meteor from '~/assets/xmas/meteor.webp';

/** Christmas & New Year campaign blocks. Styles: ~/styles/campaign.css. */

export const SALE_URL = `/collections/${CAMPAIGN.saleShelf}`;
const CODE_URL = `/collections/${CAMPAIGN.codeShelf}`;

/** True while the campaign runs: decided on the server, ended by a timer in an open tab. */
export function useCampaignActive(): boolean {
  const root = useRouteLoaderData('root') as
    | {campaignMsLeft?: number}
    | undefined;
  const msLeft = root?.campaignMsLeft ?? 0;
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (msLeft <= 0) return;
    const timer = setTimeout(() => setOver(true), Math.min(msLeft, 2 ** 31 - 1));
    return () => clearTimeout(timer);
  }, [msLeft]);
  return msLeft > 0 && !over;
}

/** Second line of the announcement bar. */
export function CampaignBarLink() {
  return (
    <Link
      to={SALE_URL}
      prefetch="intent"
      className="font-semibold text-[#F2C14E] hover:underline"
    >
      Sale on {CAMPAIGN.itemCount} items. Ends{' '}
      <span className="whitespace-nowrap">{CAMPAIGN.endsShort}</span>
    </Link>
  );
}

/** Garland under the header: its own row (height in CSS), never over text. */
export function CampaignGarland() {
  const {pathname} = useLocation();
  const active = useCampaignActive();
  if (!active || !(pathname === '/' || /^\/(products|collections)(\/|$)/.test(pathname)))
    return null;
  return (
    <div className="xm-garland" aria-hidden="true">
      <div className="xm-mid" />
      <div className="xm-g xm-a xm-glow" />
      <div className="xm-g xm-b xm-glow" />
      <div className="xm-end xm-l" />
      <div className="xm-end xm-r" />
    </div>
  );
}

function Ends() {
  return (
    <>
      {CAMPAIGN.endsLabel}{' '}
      <span className="xm-nw">({CAMPAIGN.endsLabelJapan})</span>
    </>
  );
}

/** Home, first block. */
export function CampaignHome({
  products,
}: {
  products: ProductItemFragment[] | null;
}) {
  if (!useCampaignActive()) return null;
  return (
    <>
      <section className="xm-wrap xm-camp" aria-labelledby="campaign-title">
        <div className="xm-in">
          <i className="xm-fl xm-f1" aria-hidden="true" />
          <i className="xm-fl xm-f2" aria-hidden="true" />
          <i className="xm-fl xm-f3" aria-hidden="true" />
          <div className="xm-wr" aria-hidden="true">
            <div className="xm-p">
              <img src={meteor} alt="" width="400" height="400" />
            </div>
            <div className="xm-w" />
            <div className="xm-g xm-a xm-glow" />
            <div className="xm-g xm-b xm-glow" />
          </div>
          <div>
            <p className="xm-eye">Christmas &amp; New Year</p>
            <h2 id="campaign-title">
              Japanese Beyblade X:{' '}
              <span className="xm-nw">3 to 15% off</span> {CAMPAIGN.itemCount}{' '}
              items
            </h2>
            <p className="xm-until">
              Sale ends <Ends />.
            </p>
            <div className="xm-code">
              <b>{CAMPAIGN.code}</b>
              <strong>
                Extra 5% off 3 selected <span className="xm-nw">releases</span>
              </strong>
              <p>
                Meteor Dragoon Orange, Cyclops Eye Green and Bahamut Blitz
                Black. One use per customer. Works on sale prices too.
              </p>
            </div>
            <div className="xm-cta">
              <Link className="xm-btn" to={SALE_URL} prefetch="intent">
                See the sale items
              </Link>
              <Link
                className="xm-btn xm-line"
                to={CODE_URL}
                prefetch="intent"
              >
                See the 3 eligible items
              </Link>
            </div>
          </div>
        </div>
      </section>
      {products?.length ? (
        <section className="xm-wrap pb-9 pt-1" aria-labelledby="on-sale">
          <div className="mb-4 flex items-baseline justify-between">
            <h2
              id="on-sale"
              className="m-0 text-base font-bold text-chrome-200 md:text-[22px]"
            >
              On sale
            </h2>
            <Link
              to={SALE_URL}
              prefetch="intent"
              className="text-sm font-semibold text-holo-500 hover:text-holo-600 hover:underline"
            >
              See all {CAMPAIGN.itemCount}
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} loading="eager" />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

/** Product page, only for the products the code works on. */
export function CampaignCodeNote() {
  const active = useCampaignActive();
  const root = useRouteLoaderData('root') as
    | {cart?: Promise<CartApiQueryFragment | null>}
    | undefined;
  if (!active) return null;
  return (
    <section className="xm-note" aria-label={`Discount code ${CAMPAIGN.code}`}>
      <div className="xm-bow" aria-hidden="true" />
      <div className="xm-note__t">
        <p className="xm-note__h">
          Extra 5% off with <code>{CAMPAIGN.code}</code>
        </p>
        <p>
          One use per customer. Ends <Ends />.
        </p>
      </div>
      <Suspense fallback={<ApplyCode codes={[]} />}>
        <Await resolve={root?.cart} errorElement={<ApplyCode codes={[]} />}>
          {(cart) => (
            <ApplyCode codes={(cart?.discountCodes ?? []).map((d) => d.code)} />
          )}
        </Await>
      </Suspense>
    </section>
  );
}

/**
 * Puts the code on the cart, so it is already there at checkout (owner
 * 2026-12-26). Shopify takes the 5% off once the pre-order is in the cart.
 * Codes already on the cart are kept.
 */
function ApplyCode({codes}: {codes: string[]}) {
  const applied = codes.some(
    (c) => c.toUpperCase() === CAMPAIGN.code.toUpperCase(),
  );
  if (applied) {
    return (
      <p className="xm-applied" role="status">
        Code added. The 5% comes off in your cart.
      </p>
    );
  }
  return (
    <CartForm
      route="/cart"
      action={CartForm.ACTIONS.DiscountCodesUpdate}
      inputs={{discountCodes: [CAMPAIGN.code, ...codes]}}
    >
      {(fetcher) => (
        <button
          type="submit"
          className="xm-copy"
          disabled={fetcher.state !== 'idle'}
        >
          {fetcher.state === 'idle' ? 'Apply at checkout' : 'Adding…'}
          <span className="sr-only"> code {CAMPAIGN.code}</span>
        </button>
      )}
    </CartForm>
  );
}
