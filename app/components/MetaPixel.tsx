import {useAnalytics, useLoadScript} from '@shopify/hydrogen';
import {useEffect} from 'react';

// tsv_2026's pixel (Events Manager, business 2225289111562354).
// 2026-12-17: before this component the pixel only received server events
// from checkout (PageView 2, InitiateCheckout 1 in 4 weeks) — no AddToCart,
// because a Hydrogen storefront does not run the Facebook app's web pixel.
const PIXEL_ID = '1864798061505478';

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  loaded: boolean;
  version: string;
  push: Fbq;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

type Line = {id?: string; variantId?: string; title?: string; price?: string; quantity?: number};

function installStub() {
  if (window.fbq) return;
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as Fbq;
  fbq.queue = [];
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.push = fbq;
  window.fbq = fbq;
  window._fbq = fbq;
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
  const status = useLoadScript('https://connect.facebook.net/en_US/fbevents.js');

  useEffect(() => {
    installStub();
    window.fbq?.('init', PIXEL_ID);
  }, []);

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
      const d = data as {currentLine?: {merchandise?: {id?: string; product?: {title?: string}; price?: {amount?: string; currencyCode?: string}}; quantity?: number}; products?: Line[]};
      const line = d.currentLine;
      const p = (d.products ?? [])[0];
      const id = numericId(line?.merchandise?.id) ?? numericId(p?.variantId) ?? numericId(p?.id);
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

  void status;
  return null;
}
