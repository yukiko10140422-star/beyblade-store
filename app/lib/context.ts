import {cartSetIdDefault, createHydrogenContext} from '@shopify/hydrogen';
import type {
  CountryCode,
  LanguageCode,
} from '@shopify/hydrogen/storefront-api-types';
import {toShopifyCountry} from './country-code';
import {AppSession} from '~/lib/session';
import {CART_QUERY_FRAGMENT, MONEY_FRAGMENT} from '~/lib/fragments';

/**
 * Resolve the storefront i18n context for the current request.
 *
 * Precedence:
 *   1. `customerCountry` cookie (set by a future country picker UI)
 *   2. `oxygen-buyer-country` header (Shopify Oxygen edge geo)
 *   3. Default `US`
 * Codes the Storefront API does not know (US territories, AQ, IC, bad
 * cookie values) are mapped to a valid one by toShopifyCountry (2026-12-21).
 *
 * Language is locked to EN — store is English-only at the storefront layer.
 * Country is forwarded to the Storefront API via `@inContext(country: ...)`,
 * so Markets-covered countries see localized currency, others fall back to base USD.
 */
function getLocaleFromRequest(request: Request): {
  language: LanguageCode;
  country: CountryCode;
} {
  const language: LanguageCode = 'EN';
  const cookie = request.headers.get('cookie') || '';
  const cookieMatch = cookie.match(/(?:^|;\s*)customerCountry=([A-Za-z]{2})/);
  if (cookieMatch) {
    return {language, country: toShopifyCountry(cookieMatch[1]) as CountryCode};
  }

  const buyerCountry = request.headers.get('oxygen-buyer-country');
  if (buyerCountry && /^[A-Za-z]{2}$/.test(buyerCountry)) {
    return {language, country: toShopifyCountry(buyerCountry) as CountryCode};
  }

  return {language, country: 'US' as CountryCode};
}

/** Two weeks. */
const CART_COOKIE_SECONDS = 60 * 60 * 24 * 14;

// Define the additional context object
const additionalContext = {
  // Additional context for custom properties, CMS clients, 3P SDKs, etc.
  // These will be available as both context.propertyName and context.get(propertyContext)
  // Example of complex objects that could be added:
  // cms: await createCMSClient(env),
  // reviews: await createReviewsClient(env),
} as const;

// Automatically augment HydrogenAdditionalContext with the additional context type
type AdditionalContextType = typeof additionalContext;

declare global {
  interface HydrogenAdditionalContext extends AdditionalContextType {}
}

/**
 * Creates Hydrogen context for React Router 7.9.x
 * Returns HydrogenRouterContextProvider with hybrid access patterns
 * */
export async function createHydrogenRouterContext(
  request: Request,
  env: Env,
  executionContext: ExecutionContext,
) {
  /**
   * Open a cache instance in the worker and a custom session instance.
   */
  if (!env?.SESSION_SECRET) {
    throw new Error('SESSION_SECRET environment variable is not set');
  }
  if (!env?.PUBLIC_STORE_DOMAIN) {
    throw new Error('PUBLIC_STORE_DOMAIN environment variable is not set');
  }
  if (!env?.PUBLIC_STOREFRONT_API_TOKEN) {
    throw new Error(
      'PUBLIC_STOREFRONT_API_TOKEN environment variable is not set',
    );
  }

  const waitUntil = executionContext.waitUntil.bind(executionContext);
  const [cache, session] = await Promise.all([
    caches.open('hydrogen'),
    AppSession.init(request, [env.SESSION_SECRET]),
  ]);

  const locale = getLocaleFromRequest(request);
  const hydrogenContext = createHydrogenContext(
    {
      env,
      request,
      cache,
      waitUntil,
      session,
      // Detect country from cookie / Oxygen buyer-country header so Markets-covered
      // countries see localized currency. Defaults to US.
      i18n: locale,
      cart: {
        ...(locale.country === 'SG' ? {buyerIdentity: {countryCode: locale.country}} : {}),
        queryFragment: `${MONEY_FRAGMENT}\n${CART_QUERY_FRAGMENT}`,
        // Keep the cart after the browser is closed (owner 2026-12-26). The
        // cookie holds only Shopify's cart id; no other data is added.
        setId: cartSetIdDefault({
          maxage: CART_COOKIE_SECONDS,
          secure: true,
          samesite: 'Lax',
        }),
      },
    },
    additionalContext,
  );

  return hydrogenContext;
}
