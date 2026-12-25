import type {Storefront} from '@shopify/hydrogen';

/**
 * Christmas & New Year campaign (owner approved 2026-12-25), Spin only.
 * Everything here switches itself off at `endsAt`: each loader checks the time
 * on the server on every request (pages are never cached as HTML), and an open
 * tab drops it with a timer (useCampaignActive). Prices are never written here:
 * they come from the Storefront API.
 */
export const CAMPAIGN = {
  /**
   * 2027-01-05 00:00 Japan time = 10:00 a.m. ET on January 4. The labels are
   * the last minute of the sale, US Eastern first (owner 2026-12-26).
   */
  endsAt: Date.parse('2027-01-05T00:00:00+09:00'),
  endsLabel: 'January 4 at 9:59 a.m. ET',
  endsLabelJapan: '11:59 p.m. Japan time',
  /** For the announcement bar. */
  endsShort: 'Jan 4, 9:59 a.m. ET',
  itemCount: 21,
  saleShelf: 'christmas-new-year-sale',
  code: 'PREORDER5',
  codeShelf: 'preorder5',
  /** First on the home page's "On sale" row, in this order (owner). */
  pinned: [
    'beyblade-x-ux-00-aero-pegasus-3-70a-red-version-all-included',
    'in-stock-beyblade-x-valkyrie-volt-s4-70v-metal-coat-gunmetal-red-black',
    'preorder-beyblade-x-ux-22-starter-vanish-lucifer-ww-takara-tomy-japan-dec-26',
    'beyblade-x-ux-00-knight-mail-3-85bs-metal-coat-navy-sealed-box-takara-tomy-new',
  ],
} as const;

/**
 * Shelves of the campaign. Served at /collections/<handle> like SHELVES, but
 * kept out of the menu, the category tiles, breadcrumbs and the sitemap.
 */
export function isCampaignShelf(handle: string): boolean {
  return handle === CAMPAIGN.saleShelf || handle === CAMPAIGN.codeShelf;
}

/**
 * After the campaign its two shelves send shoppers to the full Beyblade X
 * shelf (owner 2026-12-26). Temporary (302) and never stored, because the
 * same addresses may be used again next year. null while the campaign runs
 * and for every other shelf.
 */
export function campaignShelfRedirect(
  request: Request,
  handle: string | undefined,
): Response | null {
  if (!handle || !isCampaignShelf(handle) || campaignMsLeft(request) > 0) {
    return null;
  }
  return new Response(null, {
    status: 302,
    headers: {Location: '/collections/beyblade-x', 'Cache-Control': 'no-store'},
  });
}

/** Previews and local runs only: ?campaign-now=<ISO time> tests the switch. */
const TEST_HOST = /(^|\.)myshopify\.dev$|^localhost$|^127\.0\.0\.1$/i;

export function campaignNow(request: Request): number {
  const url = new URL(request.url);
  const at = url.searchParams.get('campaign-now');
  const t = at && TEST_HOST.test(url.hostname) ? Date.parse(at) : NaN;
  return Number.isFinite(t) ? t : Date.now();
}

/** Milliseconds left, 0 when it is over. */
export function campaignMsLeft(request: Request): number {
  return Math.max(0, CAMPAIGN.endsAt - campaignNow(request));
}

/** Is this product in the code's collection? (the discount uses the same one) */
export async function isCodeProduct(
  storefront: Storefront,
  handle: string,
): Promise<boolean> {
  try {
    const {collection} = await storefront.query(CAMPAIGN_CODE_QUERY, {
      variables: {handle: CAMPAIGN.codeShelf},
      cache: storefront.CacheShort(),
    });
    return !!collection?.products.nodes.some((p) => p.handle === handle);
  } catch {
    return false; // the page still renders without the note
  }
}

const CAMPAIGN_CODE_QUERY = `#graphql
  query CampaignCodeProducts(
    $handle: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    collection(handle: $handle) {
      products(first: 50) {
        nodes {
          handle
        }
      }
    }
  }
` as const;
