import {useAnalytics, useNonce} from '@shopify/hydrogen';
import {useEffect} from 'react';
import {watchConsent} from '~/lib/consent';

// tsv_2026's pixel (Events Manager, business 2225289111562354).
// 2026-12-17: before this component the pixel only received server events
// from checkout (PageView 2, InitiateCheckout 1 in 4 weeks) — no AddToCart,
// because a Hydrogen storefront does not run the Facebook app's web pixel.
const PIXEL_ID = '1864798061505478';

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

type Line = {
  id?: string;
  variantId?: string;
  title?: string;
  price?: string;
  quantity?: number;
};

/**
 * Meta's official base code, verbatim except that it does not auto-track PageView
 * (the storefront is a single-page app; PageView is sent on each Hydrogen page_viewed).
 * Run client-side by loadPixel after marketing consent (2026-12-23).
 * 2026-12-17: a hand-written fbq stub + useLoadScript loaded fbevents.js and counted
 * events, but fbevents never sent a single /tr request; the official snippet replaces it.
 */
export const META_PIXEL_SNIPPET = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${PIXEL_ID}');`;

/**
 * Runs the official base code once, client-side, only after marketing consent
 * (2026-12-23). Before, MetaPixelBase rendered it in <head> for everyone, so
 * fbevents.js loaded and fbq('init') ran before any consent. The inline script
 * carries the page's CSP nonce, as the server-rendered one did.
 */
let pixelLoaded = false;
function loadPixel(nonce?: string) {
  if (pixelLoaded || typeof document === 'undefined') return;
  pixelLoaded = true;
  const s = document.createElement('script');
  if (nonce) s.nonce = nonce;
  s.text = META_PIXEL_SNIPPET;
  document.head.appendChild(s);
}

const numericId = (gid?: string) => (gid ? gid.split('/').pop() : undefined);

/**
 * Meta Pixel for the Hydrogen storefront. Subscribes to Hydrogen analytics
 * events (only after consent allows tracking) and forwards PageView,
 * ViewContent and AddToCart to the pixel.
 */
export function MetaPixel() {
  const {subscribe, register, canTrack} = useAnalytics();
  const {ready} = register('Meta Pixel');
  const nonce = useNonce();

  // Load the pixel only with marketing consent; if consent is withdrawn later,
  // tell the pixel to stop (fbq consent revoke), and grant again if given back.
  useEffect(
    () =>
      watchConsent(({marketing}) => {
        if (marketing) {
          if (pixelLoaded) window.fbq?.('consent', 'grant');
          else loadPixel(nonce);
        } else if (pixelLoaded) {
          window.fbq?.('consent', 'revoke');
        }
      }),
    [nonce],
  );

  useEffect(() => {
    const send = (...args: unknown[]) => {
      if (canTrack()) window.fbq?.(...args);
    };

    subscribe('page_viewed', () => send('track', 'PageView'));

    subscribe('product_viewed', (data) => {
      const p = ((data as {products?: Line[]}).products ?? [])[0];
      if (!p) return;
      send('track', 'ViewContent', {
        content_ids: [numericId(p.variantId) ?? numericId(p.id)],
        content_name: p.title,
        content_type: 'product',
        value: Number(p.price) || 0,
        currency: 'USD',
      });
    });

    subscribe('product_added_to_cart', (data) => {
      const d = data as {
        currentLine?: {
          merchandise?: {
            id?: string;
            product?: {title?: string};
            price?: {amount?: string; currencyCode?: string};
          };
          quantity?: number;
        };
        products?: Line[];
      };
      const line = d.currentLine;
      const p = (d.products ?? [])[0];
      const id =
        numericId(line?.merchandise?.id) ??
        numericId(p?.variantId) ??
        numericId(p?.id);
      const price = Number(line?.merchandise?.price?.amount ?? p?.price) || 0;
      const qty = line?.quantity ?? p?.quantity ?? 1;
      send('track', 'AddToCart', {
        content_ids: id ? [id] : [],
        content_name: line?.merchandise?.product?.title ?? p?.title,
        content_type: 'product',
        value: price * qty,
        currency: line?.merchandise?.price?.currencyCode ?? 'USD',
      });
    });

    ready();
  }, [subscribe, canTrack, ready]);

  return null;
}
