/**
 * Shopify menu items carry absolute URLs on the storefront's o2.myshopify.dev
 * host (or the myshopify.com shop host). Header.tsx already rewrites them to
 * paths when rendering, but the raw menu is serialised into the page data, so
 * the o2 host was visible in every page's HTML (2026-12-21 audit). Rewrite the
 * menu once in the loader so the page data carries only in-store paths.
 * External links (other domains) are left untouched.
 */
export interface MenuItemLike {
  url?: string | null;
  items?: MenuItemLike[] | null;
  [key: string]: unknown;
}
export interface MenuLike {
  items?: MenuItemLike[] | null;
  [key: string]: unknown;
}

const SHOPIFY_HOST = /(^|\.)myshopify\.(com|dev)$/i;

/** Path + query for URLs on a Shopify or own host; anything else unchanged. */
export function localUrl(url: string | null | undefined, ownHosts: readonly string[] = []): string | null | undefined {
  if (!url || !/^https?:\/\//i.test(url)) return url;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return url;
  }
  const host = u.hostname.toLowerCase();
  const own =
    SHOPIFY_HOST.test(host) ||
    ownHosts.some((h) => {
      const bare = h.toLowerCase().replace(/^www\./, '');
      return Boolean(bare) && (host === bare || host === `www.${bare}`);
    });
  return own ? `${u.pathname}${u.search}${u.hash}` : url;
}

function mapItems(items: MenuItemLike[] | null | undefined, ownHosts: readonly string[]): MenuItemLike[] | null | undefined {
  if (!items) return items;
  return items.map((it) => ({...it, url: localUrl(it.url, ownHosts), items: mapItems(it.items, ownHosts)}));
}

/** A copy of the menu with own-host URLs turned into paths. */
export function localizeMenu<T extends MenuLike | null | undefined>(menu: T, ownHosts: readonly string[] = []): T {
  if (!menu) return menu;
  return {...menu, items: mapItems(menu.items, ownHosts)} as T;
}

/** Hostnames of a list of URLs or bare hosts (empty values skipped). */
export function hostsOf(values: ReadonlyArray<string | null | undefined>): string[] {
  const out: string[] = [];
  for (const v of values) {
    if (!v) continue;
    try {
      out.push(new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`).hostname.toLowerCase());
    } catch {
      /* not a host */
    }
  }
  return out;
}
