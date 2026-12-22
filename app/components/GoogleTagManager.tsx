import {useAnalytics, useNonce} from '@shopify/hydrogen';
import {useEffect} from 'react';
import {watchConsent} from '~/lib/consent';

const GTM_ID = 'GTM-MBMSS5JL';

declare global {
  interface Window {
    dataLayer: Record<string, unknown>[];
  }
}

/** gtag() as Google defines it: pushes the arguments object to the dataLayer. */
function gtag(..._args: unknown[]) {
  window.dataLayer = window.dataLayer || [];
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments as unknown as Record<string, unknown>);
}

let gtmLoaded = false;
let consentDefaultSet = false;

/**
 * Google Tag Manager integration for Shopify Hydrogen.
 * Subscribes to Hydrogen analytics events and pushes them to GTM's dataLayer.
 *
 * Consent (2026-12-23): Consent Mode v2 starts as "denied" for all four
 * signals; gtm.js is loaded only after the buyer allows analytics or
 * marketing (Shopify Customer Privacy API), and later changes are sent as
 * consent updates (withdrawal included). Before, gtm.js loaded on every page
 * before any consent.
 *
 * Based on: https://shopify.dev/docs/storefronts/headless/hydrogen/cookbook/gtm
 */
export function GoogleTagManager() {
  const nonce = useNonce();

  useEffect(
    () =>
      watchConsent(({analytics, marketing}) => {
        if (!consentDefaultSet) {
          gtag('consent', 'default', {
            ad_storage: 'denied',
            ad_user_data: 'denied',
            ad_personalization: 'denied',
            analytics_storage: 'denied',
          });
          consentDefaultSet = true;
        }
        const ads = marketing ? 'granted' : 'denied';
        gtag('consent', 'update', {
          ad_storage: ads,
          ad_user_data: ads,
          ad_personalization: ads,
          analytics_storage: analytics ? 'granted' : 'denied',
        });
        if ((analytics || marketing) && !gtmLoaded) {
          gtmLoaded = true;
          window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
          const s = document.createElement('script');
          s.async = true;
          if (nonce) s.nonce = nonce;
          s.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
          document.head.appendChild(s);
        }
      }),
    [nonce],
  );

  const {subscribe, canTrack} = useAnalytics();

  useEffect(() => {
    if (!canTrack()) return;

    // Page view
    subscribe('page_viewed', () => {
      window.dataLayer.push({event: 'page_view'});
    });

    // Product viewed
    subscribe('product_viewed', (data) => {
      const products = (data as Record<string, unknown>).products as
        | Array<Record<string, string>>
        | undefined;
      const product = products?.[0];
      if (!product) return;
      window.dataLayer.push({
        event: 'product_viewed',
        ecommerce: {
          items: [
            {
              item_id: product.id,
              item_name: product.title,
              price: parseFloat(product.price),
              item_brand: product.vendor,
              item_variant: product.variantTitle,
              quantity: product.quantity,
            },
          ],
        },
      });
    });

    // Add to cart
    subscribe('product_added_to_cart', (data) => {
      const d = data as Record<string, unknown>;
      const products = d.products as Array<Record<string, string>> | undefined;
      const cart = d.cart as Record<string, unknown> | undefined;
      const cost = cart?.cost as Record<string, unknown> | undefined;
      const totalAmount = cost?.totalAmount as
        | Record<string, string>
        | undefined;
      const product = products?.[0];
      if (!product) return;
      window.dataLayer.push({
        event: 'add_to_cart',
        ecommerce: {
          currency: totalAmount?.currencyCode || 'USD',
          value: parseFloat(totalAmount?.amount || '0'),
          items: [
            {
              item_id: product.id,
              item_name: product.title,
              price: parseFloat(product.price),
              item_brand: product.vendor,
              item_variant: product.variantTitle,
              quantity: product.quantity,
            },
          ],
        },
      });
    });

    // Cart viewed
    subscribe('cart_viewed', (data) => {
      const d = data as Record<string, unknown>;
      const cart = d.cart as Record<string, unknown> | undefined;
      const cost = cart?.cost as Record<string, unknown> | undefined;
      const totalAmount = cost?.totalAmount as
        | Record<string, string>
        | undefined;
      window.dataLayer.push({
        event: 'view_cart',
        ecommerce: {
          currency: totalAmount?.currencyCode || 'USD',
          value: parseFloat(totalAmount?.amount || '0'),
        },
      });
    });

    // Collection viewed
    subscribe('collection_viewed', (data) => {
      const d = data as Record<string, unknown>;
      const collection = d.collection as Record<string, string> | undefined;
      window.dataLayer.push({
        event: 'view_item_list',
        ecommerce: {
          item_list_id: collection?.id,
          item_list_name: collection?.handle,
        },
      });
    });

    // Search viewed
    subscribe('search_viewed', (data) => {
      const d = data as Record<string, unknown>;
      window.dataLayer.push({
        event: 'search',
        search_term: d.searchTerm,
      });
    });
  }, [subscribe, canTrack]);

  return null;
}
