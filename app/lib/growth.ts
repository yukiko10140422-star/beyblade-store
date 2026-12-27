/**
 * Email signup / mystery discount / contact (growth-1227, shared by the 4
 * Vault stores — canonical copy in tokyo-vaults/shared/growth, synced with
 * scripts/sync-growth.mjs; do not edit the store copies by hand).
 *
 * Settings that change behaviour live here (one place). Store-specific values
 * (club name, code prefix, art, WhatsApp) live in ~/lib/growth-store.
 */
import {GROWTH_STORE, type SocialNetwork} from '~/lib/growth-store';
import {UK_MIN_ORDER_GBP} from '~/lib/shipping';
import {SITE} from '~/lib/site';

/** When the popup may open. */
export const POPUP_TIMING = {
  /** Phones / touch: open this long after the page is loaded. */
  mobileDelayMs: 10_000,
  /** Desktop: exit intent only counts after this long on the page. */
  desktopMinMs: 4_000,
  /** After it was shown (or closed / "Maybe later"), stay quiet this long. */
  snoozeDays: 7,
  /** Paths where it never opens (cart, checkout, account, legal pages). */
  blockedPathPrefixes: ['/cart', '/checkout', '/account', '/policies', '/contact'],
} as const;

/** Browser storage key (per domain). */
export const GROWTH_STORAGE_KEY = 'vault_growth_v1';

/** Reply-time promise shown on the contact page and after sending. */
export const REPLY_TIME = 'We reply within 24 hours (Japan time, Mon–Sat).';

/**
 * Shop app store page (one Shopify store for all 4 sites). Shopify's "Follow
 * on Shop" button exists only as a Liquid filter for Online Store themes
 * (login_button action: 'follow'); a headless storefront links to the page,
 * where the visitor taps Follow. Page found 2026-12-23 (shop.app/sid/<id>).
 */
export const SHOP_FOLLOW_URL = 'https://shop.app/m/tch07nw8xa';

/**
 * Countries where marketing e-mail needs an explicit tick (GDPR / UK GDPR /
 * Swiss FADP): EU 27, EEA (IS LI NO), United Kingdom, Switzerland.
 */
const CONSENT_COUNTRIES = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR',
  'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK',
  'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH',
]);

export function consentTickRequired(country: string | null | undefined) {
  return CONSENT_COUNTRIES.has((country ?? '').toUpperCase());
}

export function consentText(storeName: string) {
  return `By signing up you agree to receive marketing emails from ${storeName}. Unsubscribe anytime.`;
}

/**
 * WhatsApp chat link, only once a real number is set in growth-store. The
 * first line names the store (one number for 4 stores) and, from a product
 * page, the product: "Hi Tokyo Spin Vault! I have a question about … <url>".
 */
export function whatsappChatUrl(about?: {title: string; url: string}): string | null {
  const n = GROWTH_STORE.whatsapp.number?.replace(/[^0-9]/g, '');
  if (!n || n.length < 8) return null;
  const text = about
    ? `Hi ${SITE.name}! I have a question about ${about.title} ${about.url}`
    : `Hi ${SITE.name}! `;
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

export function whatsappChannelUrl(): string | null {
  const u = GROWTH_STORE.whatsapp.channelUrl;
  return u && /^https:\/\/(www\.)?whatsapp\.com\/channel\//.test(u) ? u : null;
}

/**
 * THE SWITCH for issuing mystery discount codes (one place).
 *  - 'off'     : no popup, no draw anywhere (footer signup still works)
 *  - 'preview' : popup + real codes only on preview hosts (*.myshopify.dev,
 *                localhost). Production domains: no popup, no codes.
 *  - 'on'      : popup + codes everywhere.
 * 2026-12-27: stays 'preview' until the pricing owner confirms the discount
 * against the margin floor in the ops journal (coordinator instruction).
 */
export const MYSTERY_CODES = 'preview' as 'off' | 'preview' | 'on';

function isPreviewHost(requestUrl: string): boolean {
  try {
    const host = new URL(requestUrl).hostname;
    return host.endsWith('.myshopify.dev') || host === 'localhost' || host === '127.0.0.1';
  } catch {
    return false;
  }
}

/**
 * Preview hosts run the draw as a DEMO (owner trial, 2026-12-27): the result
 * is shown with a DEMO- code that is not created in Shopify, and the customer
 * gets the tag mystery-demo:<result> (not mystery:<result>, so no Flow email).
 * false → preview creates real one-time codes (for testing the whole path).
 */
export const MYSTERY_DEMO_ON_PREVIEW = true;

export function mysteryDemo(requestUrl: string): boolean {
  return MYSTERY_DEMO_ON_PREVIEW && MYSTERY_CODES !== 'on' && isPreviewHost(requestUrl);
}

export function mysteryAllowed(requestUrl: string): boolean {
  if (MYSTERY_CODES === 'on') return true;
  if (MYSTERY_CODES === 'off') return false;
  return isPreviewHost(requestUrl);
}

/**
 * THE SWITCH for the contact form (one place), same values as MYSTERY_CODES.
 * Stays 'preview' until the Shopify Flow "Metaobject entry created" →
 * internal email to info@ is on and one test message has arrived, so no
 * message sits unread behind the "reply within 24 hours" promise.
 * Off → the page shows e-mail, phone, WhatsApp and SNS only.
 */
export const CONTACT_FORM = 'preview' as 'off' | 'preview' | 'on';

export function contactFormAllowed(requestUrl: string): boolean {
  if (CONTACT_FORM === 'on') return true;
  if (CONTACT_FORM === 'off') return false;
  return isPreviewHost(requestUrl);
}

/**
 * Wholesale (owner 2026-12-27): one WhatsApp channel for all 4 stores, a chat
 * with a fixed first line, and the shop e-mail. No prices or terms (not set).
 */
export const WHOLESALE = {
  channelUrl: 'https://whatsapp.com/channel/0029VbEWkNd5PO13FAFcgu3R',
  chatFirstLine: 'Hi Tokyo Vault, wholesale inquiry: ',
} as const;

export function wholesaleChatUrl(): string | null {
  const n = GROWTH_STORE.whatsapp.number?.replace(/[^0-9]/g, '');
  if (!n || n.length < 8) return null;
  return `https://wa.me/${n}?text=${encodeURIComponent(WHOLESALE.chatFirstLine)}`;
}

/** What the root loader passes to the page (no secrets). */
export interface GrowthFlags {
  /** Server can write signups (the Admin token is set). */
  enabled: boolean;
  /** The mystery popup and draw may run on this host (MYSTERY_CODES). */
  mystery: boolean;
  /** Show the explicit consent tick (EU / EEA / UK / CH visitor). */
  consentTick: boolean;
  /**
   * UK visitor: checkout offers no shipping under £140 after discounts, so
   * the won code says so (a 10% code can take a £150 cart under the line).
   */
  ukMinimumGbp: number | null;
}

export function growthFlags(
  env: unknown,
  country: string | null | undefined,
  requestUrl: string,
): GrowthFlags {
  const token = (env as {PRIVATE_NEWSLETTER_ADMIN_TOKEN?: string})
    .PRIVATE_NEWSLETTER_ADMIN_TOKEN;
  const enabled = Boolean(token);
  return {
    enabled,
    mystery: enabled && mysteryAllowed(requestUrl),
    consentTick: consentTickRequired(country),
    ukMinimumGbp: (country ?? '').toUpperCase() === 'GB' ? UK_MIN_ORDER_GBP : null,
  };
}

export const SOCIAL_NAMES: Record<SocialNetwork, string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  x: 'X',
  facebook: 'Facebook',
};

/** Profile URLs for Organization.sameAs (structured data). */
export function socialProfileUrls(): string[] {
  return GROWTH_STORE.socials.map((s) => s.url);
}

/** DM links for the contact page ("Message us on …"). */
export function socialDmLinks(): Array<{network: SocialNetwork; label: string; href: string}> {
  return GROWTH_STORE.socials
    .filter((s) => s.dmUrl)
    .map((s) => ({network: s.network, label: `Message us on ${SOCIAL_NAMES[s.network]}`, href: s.dmUrl as string}));
}
