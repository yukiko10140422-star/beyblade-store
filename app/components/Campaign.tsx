import {Suspense, useEffect, useState} from 'react';
import {Await, Link, useLocation, useRouteLoaderData} from 'react-router';
import {CartForm} from '@shopify/hydrogen';
import type {CartApiQueryFragment} from 'storefrontapi.generated';
import {CAMPAIGN} from '~/lib/campaign';

/** Christmas & New Year campaign blocks. Styles: ~/styles/campaign.css. */

export const CODE_URL = `/collections/${CAMPAIGN.codeShelf}`;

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
      to={CODE_URL}
      prefetch="intent"
      className="font-semibold text-[#F2C14E] hover:underline"
    >
      5% off 3 items. Ends{' '}
      <span className="whitespace-nowrap">{CAMPAIGN.endsShort}</span>
    </Link>
  );
}

/** Garland under the header: its own row (height in CSS), never over text. */
export function CampaignGarland() {
  const {pathname} = useLocation();
  const active = useCampaignActive();
  if (!active || !pathname.startsWith('/products/'))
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

/** Only the three products in the live code collection qualify. */
export function CampaignHome() {
  if (!useCampaignActive()) return null;
  return (
    <section className="xm-wrap sv-event" aria-label="Limited offer">
      <Link className="sv-code" to={CODE_URL}>
        <b>{CAMPAIGN.code}</b>
        <span>5% off 3 releases</span>
        <span className="sv-code-link">See the 3 eligible items</span>
        <span aria-hidden="true">→</span>
      </Link>
    </section>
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
