import {SCOPE_QUERY, blogPath} from '~/lib/site';

/**
 * Which products, shelf links and related guides each article shows
 * (2026-12-25 SEO plan A–E, P1-4). Products are queried with SCOPE_QUERY and
 * filtered with isOwnProduct like every other list. Titles here are the
 * articles' own titles (used only for links from shelves and product pages).
 */
export interface GuideLink {
  label: string;
  href: string;
}

export interface ArticleGuide {
  title: string;
  productsHeading: string;
  /** Storefront search terms (SCOPE_QUERY is added by articleProductsQuery). */
  productQuery: string;
  /** Extra Storefront terms to leave products out (e.g. -tag:"era-old-back"). */
  exclude?: string;
  /** Only products whose title matches / does not match (12-25 audit). */
  titleInclude?: RegExp;
  titleExclude?: RegExp;
  cta: GuideLink[];
  related: string[];
  /** Also show three of the products right under the first answer (2026-12-26). */
  shopAtTop?: boolean;
}

export const GUIDE_BLOG = 'ニュース';

/**
 * Day an article's text was replaced (Japan date). Shopify's Storefront API
 * gives only the published date. Add a line when a published article is
 * rewritten; the page shows "Updated …" and JSON-LD dateModified uses it.
 */
export const ARTICLE_UPDATED: Readonly<Record<string, string>> = {
  // US notes, Hasbro names and wording (journal #5552).
  'best-beyblade-x-combos-2026': '2026-12-26',
  'beyblade-x-parts-compatibility-chart': '2026-12-26',
  'takara-tomy-vs-hasbro-beyblades-comparison': '2026-12-26',
  'beyblade-x-new-releases-nov-dec-2026': '2026-12-26',
  'ux-22-vanish-lucifer-ww': '2026-12-26',
  'beyblade-x-random-booster-vol-12-bx-55': '2026-12-26',
  // Duty rule and wording after the first publication on the same day.
  'how-to-buy-beyblade-x-from-japan': '2026-12-26',
  'beyblade-x-stadiums-compared': '2026-12-26',
  'best-beyblade-x-bits-by-type': '2026-12-26',
};

export function articleHref(handle: string): string {
  return `/blogs/${blogPath(GUIDE_BLOG)}/${handle}`;
}

export const ARTICLE_GUIDES: Readonly<Record<string, ArticleGuide>> = {
  'best-beyblade-x-combos-2026': {
    title: 'Best Beyblade X Combos 2026: Stock and Tournament Builds',
    productsHeading: 'Single Beyblades in stock',
    productQuery: 'tag:"single-bey"',
    shopAtTop: true,
    cta: [
      {label: 'Shop single Beyblades', href: '/collections/single-beys'},
      {label: 'Blades', href: '/collections/beyblade-x-blades'},
      {label: 'Ratchets', href: '/collections/beyblade-x-ratchets'},
      {label: 'Bits', href: '/collections/beyblade-x-bits'},
    ],
    related: [
      'beyblade-x-parts-compatibility-chart',
      'beyblade-x-new-releases-nov-dec-2026',
      'takara-tomy-vs-hasbro-beyblades-comparison',
      'best-beyblade-x-bits-by-type',
    ],
  },
  'beyblade-x-parts-compatibility-chart': {
    title: 'Beyblade X Parts List: Ratchets and Bits With Photos',
    productsHeading: 'Beyblade X parts in stock',
    productQuery: 'tag:"beyblade-x-part-single"',
    cta: [
      {label: 'Shop Blades', href: '/collections/beyblade-x-blades'},
      {label: 'Ratchets', href: '/collections/beyblade-x-ratchets'},
      {label: 'Bits', href: '/collections/beyblade-x-bits'},
    ],
    related: [
      'best-beyblade-x-combos-2026',
      'takara-tomy-vs-hasbro-beyblades-comparison',
      'beyblade-x-new-releases-nov-dec-2026',
      'best-beyblade-x-bits-by-type',
    ],
  },
  'takara-tomy-vs-hasbro-beyblades-comparison': {
    title: 'Takara Tomy vs Hasbro Beyblade X: Differences and How to Tell Them Apart',
    productsHeading: 'Takara Tomy starters in stock',
    productQuery: 'tag:"starter"',
    cta: [
      {label: 'Shop Takara Tomy starters', href: '/collections/starters'},
      {label: 'All Beyblade X', href: '/collections/beyblade-x'},
    ],
    related: [
      'how-to-tell-authentic-beyblade-spotting-fakes',
      'best-beyblade-x-combos-2026',
      'beyblade-x-parts-compatibility-chart',
      'how-to-buy-beyblade-x-from-japan',
    ],
  },
  'how-to-tell-authentic-beyblade-spotting-fakes': {
    title: 'How to Tell If a Beyblade X Is Fake: 6 Checks Before You Buy',
    productsHeading: 'Takara Tomy starters in stock',
    productQuery: 'tag:"starter"',
    cta: [
      {label: 'Shop Takara Tomy starters', href: '/collections/starters'},
      {label: 'All Beyblade X', href: '/collections/beyblade-x'},
    ],
    related: [
      'takara-tomy-vs-hasbro-beyblades-comparison',
      'beyblade-x-parts-compatibility-chart',
      'best-beyblade-x-combos-2026',
    ],
  },
  'wbba-exclusive-beyblade-collectors-guide': {
    title: 'Beyblade X Tournament Prizes and Limited Versions',
    productsHeading: 'Limited Beyblades in stock',
    productQuery: 'tag:"limited"',
    cta: [{label: 'Shop limited Beyblades', href: '/collections/rare-exclusive'}],
    related: [
      'beyblade-x-dmm-kuji-vol-2-prize-guide',
      'beyblade-x-new-releases-nov-dec-2026',
      'how-to-tell-authentic-beyblade-spotting-fakes',
    ],
  },
  'beyblade-x-new-releases-nov-dec-2026': {
    title: 'Beyblade X Releases for November and December 2026: BX-54, CX-20, BX-55 and UX-22',
    productsHeading: 'Pre-orders',
    productQuery: 'tag:"pre-order"',
    cta: [
      {label: 'Shop pre-orders', href: '/collections/pre-order'},
      {label: 'All Beyblade X', href: '/collections/beyblade-x'},
    ],
    related: [
      'best-beyblade-x-combos-2026',
      'beyblade-x-dmm-kuji-vol-2-prize-guide',
      'beyblade-x-parts-compatibility-chart',
    ],
  },
  'beyblade-x-dmm-kuji-vol-2-prize-guide': {
    title: 'Beyblade X DMM Kuji Vol.2: What Each Prize Is',
    productsHeading: 'Limited Beyblades in stock',
    productQuery: 'tag:"limited"',
    cta: [{label: 'Shop limited Beyblades', href: '/collections/rare-exclusive'}],
    related: [
      'wbba-exclusive-beyblade-collectors-guide',
      'beyblade-x-new-releases-nov-dec-2026',
      'best-beyblade-x-combos-2026',
    ],
  },
  'how-to-buy-beyblade-x-from-japan': {
    title: 'How to Buy Beyblade X From Japan: US Duties and Shipping',
    productsHeading: 'Takara Tomy starters in stock',
    productQuery: 'tag:"starter"',
    cta: [
      {label: 'Shop Takara Tomy starters', href: '/collections/starters'},
      {label: 'All Beyblade X', href: '/collections/beyblade-x'},
    ],
    related: [
      'takara-tomy-vs-hasbro-beyblades-comparison',
      'beyblade-x-stadiums-compared',
      'how-to-tell-authentic-beyblade-spotting-fakes',
    ],
  },
  'beyblade-x-stadiums-compared': {
    title: 'Beyblade X Stadium Sizes Compared: Takara Tomy vs Hasbro',
    productsHeading: 'Stadiums in stock',
    productQuery: 'tag:"stadium"',
    cta: [
      {label: 'Shop stadiums', href: '/collections/stadiums'},
      {label: 'Launchers', href: '/collections/launchers-accessories'},
    ],
    related: [
      'how-to-buy-beyblade-x-from-japan',
      'best-beyblade-x-combos-2026',
      'takara-tomy-vs-hasbro-beyblades-comparison',
    ],
  },
  'best-beyblade-x-bits-by-type': {
    title: 'Best Beyblade X Bits by Type: Attack, Stamina and Defense',
    productsHeading: 'Beyblade X parts in stock',
    productQuery: 'tag:"beyblade-x-part-single"',
    cta: [
      {label: 'Shop Bits', href: '/collections/beyblade-x-bits'},
      {label: 'Ratchets', href: '/collections/beyblade-x-ratchets'},
      {label: 'Blades', href: '/collections/beyblade-x-blades'},
    ],
    related: [
      'beyblade-x-parts-compatibility-chart',
      'best-beyblade-x-combos-2026',
      'beyblade-x-stadiums-compared',
    ],
  },
  'ux-22-vanish-lucifer-ww': {
    title: 'Beyblade X Vanish Lucifer WW (UX-22): How the Barrier Works and Which Bits to Try',
    productsHeading: 'Pre-orders',
    productQuery: 'tag:"pre-order"',
    cta: [
      {label: 'Shop pre-orders', href: '/collections/pre-order'},
      {label: 'Bits', href: '/collections/beyblade-x-bits'},
    ],
    related: [
      'beyblade-x-random-booster-vol-12-bx-55',
      'beyblade-x-new-releases-nov-dec-2026',
      'best-beyblade-x-combos-2026',
    ],
  },
  'beyblade-x-random-booster-vol-12-bx-55': {
    title: 'Beyblade X Random Booster Vol. 12 (BX-55): All 6 Beys, the Rare and What Each One Gives You',
    productsHeading: 'Pre-orders',
    productQuery: 'tag:"pre-order"',
    cta: [
      {label: 'Shop pre-orders', href: '/collections/pre-order'},
      {label: 'Random Boosters', href: '/collections/random-boosters'},
    ],
    related: [
      'ux-22-vanish-lucifer-ww',
      'beyblade-x-new-releases-nov-dec-2026',
      'beyblade-x-parts-compatibility-chart',
    ],
  },
};

/**
 * Pre-orders are left out unless the block is about pre-orders: the headings
 * say "in stock" (12-25 audit H1).
 */
export function articleProductsQuery(g: ArticleGuide): string {
  const preorder = /pre-?order/i.test(g.productQuery);
  return [
    g.productQuery,
    preorder ? '' : '-tag:"pre-order" -tag:"preorder"',
    g.exclude ?? '',
    SCOPE_QUERY,
    'available_for_sale:true',
  ]
    .filter(Boolean)
    .join(' ');
}

/** Title checks after the query (Storefront search cannot match on words reliably). */
export function keepForGuide(
  g: ArticleGuide,
  p: {title: string; tags?: readonly string[] | null},
): boolean {
  const preorder = /pre-?order/i.test(g.productQuery);
  if (!preorder && (p.tags ?? []).some((t) => /^pre-?order$/i.test(t))) return false;
  if (g.titleInclude && !g.titleInclude.test(p.title)) return false;
  if (g.titleExclude && g.titleExclude.test(p.title)) return false;
  return true;
}

/** A sentence that ends in the link, for guides about one product (2026-12-26). */
const GUIDE_LINES: Readonly<Record<string, {before: string; link: string}>> = {
  'ux-22-vanish-lucifer-ww': {
    before: 'See how the barrier works and which Bits to try in our',
    link: 'Vanish Lucifer WW guide',
  },
  'beyblade-x-random-booster-vol-12-bx-55': {
    before: 'See all 6 Beys and what you get from each one in our',
    link: 'Random Booster Vol. 12 (BX-55) guide',
  },
};

function guide(handle: string) {
  const g = ARTICLE_GUIDES[handle];
  return g
    ? {
        handle,
        href: articleHref(handle),
        title: g.title,
        line: GUIDE_LINES[handle],
      }
    : null;
}

/** The guide linked from a product page (P1-4), by the product's shelf tags. */
export function guideForProduct(p: {
  handle?: string | null;
  tags?: readonly string[] | null;
  title?: string | null;
  vendor?: string | null;
}) {
  const tags = (p.tags ?? []).map((t) => t.toLowerCase());
  if (tags.includes('stadium')) return guide('beyblade-x-stadiums-compared');
  if (p.handle === 'beyblade-x-bit-parts') return guide('best-beyblade-x-bits-by-type');
  if (tags.includes('beyblade-x-part-single') || tags.includes('parts-accessories'))
    return guide('beyblade-x-parts-compatibility-chart');
  // By set number, not by the pre-order tag: the tag goes when the item ships.
  if (/\bUX-?22\b/i.test(p.title ?? '')) return guide('ux-22-vanish-lucifer-ww');
  if (/\bBX-?55\b/i.test(p.title ?? ''))
    return guide('beyblade-x-random-booster-vol-12-bx-55');
  if (tags.includes('pre-order')) return guide('beyblade-x-new-releases-nov-dec-2026');
  if (tags.includes('single-bey')) return guide('best-beyblade-x-combos-2026');
  return guide('takara-tomy-vs-hasbro-beyblades-comparison');
}

const SHELF_GUIDE: Readonly<Record<string, string | readonly string[]>> = {
  'beyblade-x': 'best-beyblade-x-combos-2026',
  'single-beys': 'best-beyblade-x-combos-2026',
  'pre-order': [
    'beyblade-x-new-releases-nov-dec-2026',
    'ux-22-vanish-lucifer-ww',
    'beyblade-x-random-booster-vol-12-bx-55',
  ],
  starters: 'takara-tomy-vs-hasbro-beyblades-comparison',
  boosters: 'takara-tomy-vs-hasbro-beyblades-comparison',
  'random-boosters': 'beyblade-x-random-booster-vol-12-bx-55',
  'parts-accessories': 'beyblade-x-parts-compatibility-chart',
  'beyblade-x-blades': 'beyblade-x-parts-compatibility-chart',
  'beyblade-x-ratchets': 'beyblade-x-parts-compatibility-chart',
  'beyblade-x-bits': [
    'best-beyblade-x-bits-by-type',
    'beyblade-x-parts-compatibility-chart',
  ],
  stadiums: 'beyblade-x-stadiums-compared',
  'all-beyblades': 'how-to-buy-beyblade-x-from-japan',
  'rare-exclusive': 'wbba-exclusive-beyblade-collectors-guide',
};

/** The guides linked from a shelf page (P1-4), in the order shown. */
export function guidesForShelf(handle: string | null | undefined) {
  const h = handle ? SHELF_GUIDE[handle] : undefined;
  return [h ?? []]
    .flat()
    .map(guide)
    .filter((g) => g !== null);
}
