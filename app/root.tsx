import {loadShelfCounts} from '~/lib/shelf-counts';
import {partsBuilderReady} from '~/lib/parts-builder';
import {detectedCountry} from '~/lib/buyer-country';
import {growthFlags} from '~/lib/growth';
import {GrowthMount} from '~/components/growth/GrowthMount';
import {CHECKOUT_DOMAIN_FALLBACK} from '~/lib/shipping';
import {Analytics, getShopAnalytics, useNonce} from '@shopify/hydrogen';
import {
  Outlet,
  useRouteError,
  isRouteErrorResponse,
  type ShouldRevalidateFunction,
  Links,
  Meta,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
  useLocation,
} from 'react-router';
import type {Route} from './+types/root';
const favicon = '/favicon.png';
import {FOOTER_QUERY, HEADER_QUERY} from '~/lib/fragments';
import {localizeMenu} from '~/lib/menu-urls';
import {SITE_URL} from '~/lib/constants';
import appStyles from '~/styles/app.css?url';
import campaignStyles from '~/styles/campaign.css?url';
import {campaignMsLeft, campaignNow} from '~/lib/campaign';
import {japanDay} from '~/lib/pre-order';
import {useCampaignActive} from '~/components/Campaign';
import {PageLayout} from './components/PageLayout';
import {SgShopping, SgGuide} from './components/SgShopping';
import {GoogleTagManager} from './components/GoogleTagManager';
import {MetaPixel} from './components/MetaPixel';

export type RootLoader = typeof loader;

/**
 * This is important to avoid re-fetching root queries on sub-navigations
 */
export const shouldRevalidate: ShouldRevalidateFunction = ({
  formMethod,
  currentUrl,
  nextUrl,
}) => {
  // revalidate when a mutation is performed e.g add to cart, login...
  if (formMethod && formMethod !== 'GET') return true;

  // revalidate when manually revalidating via useRevalidator
  if (currentUrl.toString() === nextUrl.toString()) return true;

  // Defaulting to no revalidation for root loader data to improve performance.
  // When using this feature, you risk your UI getting out of sync with your server.
  // Use with caution. If you are uncomfortable with this optimization, update the
  // line below to `return defaultShouldRevalidate` instead.
  // For more details see: https://remix.run/docs/en/main/route/should-revalidate
  return false;
};

/**
 * The main and reset stylesheets are added in the Layout component
 * to prevent a bug in development HMR updates.
 *
 * This avoids the "failed to execute 'insertBefore' on 'Node'" error
 * that occurs after editing and navigating to another page.
 *
 * It's a temporary fix until the issue is resolved.
 * https://github.com/remix-run/remix/issues/9242
 */
// Vault series type: Inter everywhere; JetBrains Mono for model numbers
// (600: part codes in guide articles, so they are not faux-bold).
export const FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&display=swap';

export function links() {
  return [
    {rel: 'preconnect', href: 'https://cdn.shopify.com'},
    {rel: 'preconnect', href: 'https://shop.app'},
    {rel: 'preconnect', href: 'https://fonts.googleapis.com'},
    {
      rel: 'preconnect',
      href: 'https://fonts.gstatic.com',
      crossOrigin: 'anonymous' as const,
    },
    // NOTE: Font <link> tags (preload + print-media stylesheet) are emitted
    // directly in <Layout> because React Router's Links component drops
    // data-* attributes, which the non-blocking font swap script depends on.
    {rel: 'icon', type: 'image/png', href: favicon},
    {rel: 'apple-touch-icon', href: '/images/logo.png'},
    {rel: 'manifest', href: '/site.webmanifest'},
  ];
}

export async function loader(args: Route.LoaderArgs) {
  // Start fetching non-critical data without blocking time to first byte
  const deferredData = loadDeferredData(args);

  // Await the critical data required to render initial state of the page
  const criticalData = await loadCriticalData(args);

  const {storefront, env} = args.context;

  return {
    ...deferredData,
    ...criticalData,
    publicStoreDomain: env.PUBLIC_STORE_DOMAIN,
    shop: getShopAnalytics({
      storefront,
      publicStorefrontId: env.PUBLIC_STOREFRONT_ID,
    }),
    // The buyer's country only when actually known (cookie / Oxygen geo).
    buyerCountry: detectedCountry(args.request),
    // Signup / mystery popup switches (no secrets), growth-1227.
    growth: growthFlags(env, detectedCountry(args.request), args.request.url),
    // Christmas & New Year campaign: 0 once it is over (checked per request).
    campaignMsLeft: campaignMsLeft(args.request),
    // Today in Japan: pre-order texts change on the release day.
    japanToday: japanDay(campaignNow(args.request)),
    consent: {
      checkoutDomain: env.PUBLIC_CHECKOUT_DOMAIN || CHECKOUT_DOMAIN_FALLBACK,
      storefrontAccessToken: env.PUBLIC_STOREFRONT_API_TOKEN,
      withPrivacyBanner: true,
      // localize the privacy banner
      country: args.context.storefront.i18n.country,
      language: args.context.storefront.i18n.language,
    },
  };
}

/**
 * Load data necessary for rendering content above the fold. This is the critical data
 * needed to render the page. If it's unavailable, the whole page should 400 or 500 error.
 */
async function loadCriticalData({context}: Route.LoaderArgs) {
  const {storefront} = context;

  const [header, shelfCounts, partsReady] = await Promise.all([
    storefront.query(HEADER_QUERY, {
      cache: storefront.CacheLong(),
      variables: {
        headerMenuHandle: 'main-menu', // Adjust to your header menu handle
      },
    }),
    // Spin products per shelf: entry points hide empty shelves.
    loadShelfCounts(storefront),
    // Header link to the parts builder only while its 3 products are live.
    partsBuilderReady(storefront),
  ]);

  // Menu URLs in the page data carry only in-store paths (no o2 / myshopify host).
  return {header: header && {...header, menu: localizeMenu(header.menu)}, shelfCounts, partsReady};
}

/**
 * Load data for rendering content below the fold. This data is deferred and will be
 * fetched after the initial page load. If it's unavailable, the page should still 200.
 * Make sure to not throw any errors here, as it will cause the page to 500.
 */
function loadDeferredData({context}: Route.LoaderArgs) {
  const {storefront, customerAccount, cart} = context;

  // defer the footer query (below the fold)
  const footer = storefront
    .query(FOOTER_QUERY, {
      cache: storefront.CacheLong(),
      variables: {
        footerMenuHandle: 'footer', // Adjust to your footer menu handle
      },
    })
    .then((f) => (f ? {...f, menu: localizeMenu(f.menu)} : f))
    .catch((error: Error) => {
      // Log query errors, but don't throw them so the page can still render
      console.error(error);
      return null;
    });
  return {
    cart: cart.get(),
    isLoggedIn: customerAccount.isLoggedIn(),
    footer,
  };
}

/** Only the paging part of a query string: ?page=N (N >= 2) or Hydrogen's cursor + direction. */
function pagingQuery(search: string): string {
  const params = new URLSearchParams(search);
  // A filtered list (?game=…&page=3) is not the same list as ?page=3: its
  // canonical is the unfiltered first page (12-25 audit).
  const PAGING = new Set(['page', 'cursor', 'direction']);
  if ([...params.keys()].some((k) => !PAGING.has(k))) return '';
  const out = new URLSearchParams();
  const page = Number(params.get('page'));
  if (Number.isInteger(page) && page >= 2) out.set('page', String(page));
  const cursor = params.get('cursor');
  const direction = params.get('direction');
  if (cursor && (direction === 'next' || direction === 'previous')) {
    out.set('direction', direction);
    out.set('cursor', cursor);
  }
  const q = out.toString();
  return q ? `?${q}` : '';
}

export function Layout({children}: {children?: React.ReactNode}) {
  const nonce = useNonce();
  const location = useLocation();
  const campaign = useCampaignActive();
  // Strip trailing slash for consistency with og:url (except for root "/").
  // Root becomes SITE_URL with no slash, matching og:url exactly.
  const pathname =
    location.pathname === '/' ? '' : location.pathname.replace(/\/$/, '');
  // 2 ページ目以降は自分を指す (2026-12-01、#1622)。並べ替え・絞り込みの引数は付けない (1 つの棚に寄せる)
  const canonicalUrl = `${SITE_URL}${pathname}${pagingQuery(location.search)}`;

  return (
    <html lang="en" className="dark">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <meta name="theme-color" content="#FBFAF7" />
        {/* Meta (Facebook) domain verification -- must be server-rendered in <head> */}
        <meta name="facebook-domain-verification" content="gvlg5d6mo5ucytw1zvllw6psyaag56" />
        {/* Search engine & social verification -- replace PLACEHOLDER with real values */}
        <meta
          name="google-site-verification"
          content="dBEliAsnYr0LPP5coO3av3reeWXrzpmJ9AwvsMQZVyY"
        />
        <meta
          name="p:domain_verify"
          content="2d861d68f97ec2ce9b173da9cdcf50b6"
        />
        <meta name="msvalidate.01" content="E97753D3F97C661E3363E96380EEACDA" />
        <link rel="canonical" href={canonicalUrl} />
        <link rel="stylesheet" href={appStyles}></link>
        {campaign && <link rel="stylesheet" href={campaignStyles} />}
        {/* Non-blocking font load (Filament-Group "preload + media swap" pattern).
            Written directly in JSX rather than via links() because React Router's
            <Links> strips data-* attributes, which the swap script below depends on.
              1. preload — fetch CSS early at high priority, no render block.
              2. stylesheet media="print" — browser fetches but does not apply to
                 screen, so it does NOT block first paint.
              3. Inline script below flips media="print" -> "all" once loaded.
              4. <noscript> fallback applies the stylesheet when JS is disabled. */}
        <link rel="preload" as="style" href={FONTS_HREF} />
        <link
          rel="stylesheet"
          href={FONTS_HREF}
          media="print"
          data-font-swap="pending"
        />
        <noscript>
          <link rel="stylesheet" href={FONTS_HREF} />
        </noscript>
        <Meta />
        <Links />
        {/* Swap fonts stylesheet from media="print" -> "all" once loaded.
            Pairs with the preload + print-media link emitted by links().
            Runs synchronously at parse time so the swap fires before fonts
            finish downloading; falls back to system fonts via font-display:swap. */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `(function(){var l=document.querySelector('link[data-font-swap="pending"]');if(!l)return;function s(){l.media='all';l.removeAttribute('data-font-swap');}if(l.sheet){s();}else{l.addEventListener('load',s,{once:true});}})();`,
          }}
        />
      </head>
      <body className="bg-vault-950 text-chrome-300 font-body antialiased min-h-screen flex flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[200] focus:bg-silver-500 focus:text-white focus:px-4 focus:py-2 focus:rounded-[4px] focus:font-heading focus:text-sm"
        >
          Skip to content
        </a>
        {children}
        <ScrollRestoration nonce={nonce} />
        <Scripts nonce={nonce} />
      </body>
    </html>
  );
}

export default function App() {
  const data = useRouteLoaderData<RootLoader>('root');

  if (!data) {
    return <Outlet />;
  }

  return (
    <Analytics.Provider
      cart={data.cart}
      shop={data.shop}
      consent={data.consent}
    >
      <GoogleTagManager />
      <MetaPixel />
      <SgShopping country={data.buyerCountry} cart={data.cart}>
        <PageLayout {...data}>
          <SgGuide />
          <Outlet />
        </PageLayout>
      </SgShopping>
      <GrowthMount growth={data.growth} />
    </Analytics.Provider>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  // Header, menu, search and footer around a "not found" page (owner
  // 2026-12-26), when the root data was read. Other errors stay plain: they may
  // come from the layout itself.
  const data = useRouteLoaderData<RootLoader>('root');
  const response = isRouteErrorResponse(error) ? error : null;
  const errorStatus = response?.status ?? 500;
  const notFound = errorStatus === 404;
  const errorMessage = response
    ? (response.data?.message ?? response.data)
    : error instanceof Error
      ? error.message
      : 'Unknown error';

  const page = (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-14 text-center md:py-20">
      <title>{`${notFound ? 'Page not found' : 'Something went wrong'} | Tokyo Spin Vault`}</title>
      <p className="m-0 text-sm text-chrome-400">{errorStatus}</p>
      <h1 className="mb-3 mt-1 text-[26px] font-bold text-chrome-200 md:text-[32px]">
        {notFound ? 'Page not found' : 'Something went wrong'}
      </h1>
      {notFound ? (
        <p className="mb-6 mt-0 text-[15px]">
          The address may have changed, or the item is no longer listed. Try a
          search or the menu.
        </p>
      ) : (
        errorMessage && (
          <p className="mb-6 mt-0 text-sm text-chrome-500">{errorMessage}</p>
        )
      )}
      {notFound && (
        <form
          method="get"
          action="/search"
          role="search"
          className="mb-6 flex w-full gap-2"
        >
          <input
            type="search"
            name="q"
            aria-label="Search"
            placeholder="Search"
            className="h-11 min-w-0 flex-1 rounded-[4px] border border-[#8F897D] bg-white px-3 text-base text-chrome-200"
          />
          <button
            type="submit"
            className="h-11 rounded-[4px] bg-holo-500 px-5 text-[15px] font-semibold text-white hover:bg-holo-600"
          >
            Search
          </button>
        </form>
      )}
      <a
        href="/"
        className="inline-flex items-center gap-2 bg-silver-500 hover:bg-silver-400 text-white font-heading text-sm px-6 py-3 rounded-[4px] transition-all"
      >
        Back to the home page
      </a>
    </div>
  );
  if (!data || !response) return page;
  return (
    <Analytics.Provider
      cart={data.cart}
      shop={data.shop}
      consent={data.consent}
    >
      <PageLayout {...data}>{page}</PageLayout>
    </Analytics.Provider>
  );
}
