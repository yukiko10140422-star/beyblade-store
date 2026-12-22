/**
 * The buyer's consent from Shopify's Customer Privacy API (2026-12-23,
 * owner-approved). Scripts we load ourselves (Meta Pixel, Google Tag Manager)
 * need their own consent handling — Shopify: "Scripts that you load separately
 * need their own consent handling" (shopify.dev/docs/storefronts/hydrogen/analytics).
 * Before this, fbevents.js and gtm.js were loaded on every page before any
 * consent; only the events were held back.
 *
 * `watchConsent` calls back with the current state as soon as the API is
 * there (Hydrogen's Analytics.Provider loads it), and again whenever the buyer
 * gives or changes consent (`visitorConsentCollected`). Where no consent is
 * needed (e.g. the US) the API reports both as allowed, so nothing changes there.
 */

export interface ConsentState {
  marketing: boolean;
  analytics: boolean;
}

interface CustomerPrivacy {
  marketingAllowed?: () => boolean;
  analyticsProcessingAllowed?: () => boolean;
}

function customerPrivacy(): CustomerPrivacy | null {
  const w = window as unknown as {Shopify?: {customerPrivacy?: CustomerPrivacy}};
  return w.Shopify?.customerPrivacy ?? null;
}

export function readConsent(): ConsentState | null {
  const cp = customerPrivacy();
  if (!cp?.marketingAllowed || !cp.analyticsProcessingAllowed) return null;
  return {
    marketing: Boolean(cp.marketingAllowed()),
    analytics: Boolean(cp.analyticsProcessingAllowed()),
  };
}

/** Calls back on every consent state seen; returns a cleanup function. */
export function watchConsent(onState: (state: ConsentState) => void): () => void {
  let last = '';
  const emit = () => {
    const s = readConsent();
    if (!s) return;
    const key = `${s.marketing}/${s.analytics}`;
    if (key === last) return;
    last = key;
    onState(s);
  };
  const events = ['shopifyCustomerPrivacyApiLoaded', 'visitorConsentCollected'];
  for (const e of events) document.addEventListener(e, emit);
  // The API may already be there, or arrive without an event: look for a while.
  emit();
  let tries = 0;
  const timer = window.setInterval(() => {
    emit();
    if (++tries >= 30) window.clearInterval(timer);
  }, 1000);
  return () => {
    for (const e of events) document.removeEventListener(e, emit);
    window.clearInterval(timer);
  };
}
