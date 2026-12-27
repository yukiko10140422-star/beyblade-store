import data from '~/data/ebay-reviews.json';
import type {EbayReview} from '~/lib/ebay-reviews';

/**
 * Server-only selection of the eBay photo reviews (the JSON is not sent to
 * the browser; loaders return only the reviews a page shows).
 */
type Stored = EbayReview & {keys: string[]};
const REVIEWS = data.reviews as Stored[];
const IDF = data.idf as Record<string, number>;

export const REVIEWS_PER_PAGE = 24;

const strip = (r: Stored): EbayReview => ({
  id: r.id,
  acct: r.acct,
  date: r.date,
  user: r.user,
  userScore: r.userScore,
  text: r.text,
  item: r.item,
  lid: r.lid,
  handle: r.handle,
  photos: r.photos,
});

export function reviewTotal(): number {
  return REVIEWS.length;
}

/** One page of the full list, newest first. null when the page does not exist. */
export function reviewsPage(page: number) {
  const pages = Math.max(1, Math.ceil(REVIEWS.length / REVIEWS_PER_PAGE));
  if (!Number.isInteger(page) || page < 1 || page > pages) return null;
  const start = (page - 1) * REVIEWS_PER_PAGE;
  return {
    reviews: REVIEWS.slice(start, start + REVIEWS_PER_PAGE).map(strip),
    page,
    pages,
    total: REVIEWS.length,
  };
}

/** Newest reviews, one per eBay listing. */
export function latestReviews(n: number): EbayReview[] {
  const seen = new Set<string>();
  const out: EbayReview[] = [];
  for (const r of REVIEWS) {
    if (seen.has(r.lid)) continue;
    seen.add(r.lid);
    out.push(strip(r));
    if (out.length >= n) break;
  }
  return out;
}

const STOP = new Set(
  'japan japanese new from with set the and for takara tomy bandai official limited edition version ver used sealed ship shipping fast free duty stock day biz box type types size original pre order preorder presale release psl ddp only all included jp nintendo pokemon center'.split(' '),
);
/** Same words as build-data.mjs `tokens`. */
export function reviewTokens(s: string): string[] {
  return [
    ...new Set(
      s
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/([a-z]{2})-(\d{2})/g, '$1$2')
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w)),
    ),
  ];
}

/** A review of the same item, or of the same line (shared rare words); otherwise none. */
const MIN_MATCH = 1.5;

/**
 * Reviews for a product page: the same item first (same handle or the eBay
 * listing in the product's `ebay-<id>` tag), then the same line, then the
 * newest. At most one review per eBay listing.
 */
export function reviewsForProduct(
  product: {handle: string; title: string; tags?: readonly string[] | null},
  n: number,
): EbayReview[] {
  const tags = new Set((product.tags ?? []).map((t) => t.toLowerCase()));
  const words = reviewTokens(product.title);
  const scored = REVIEWS.map((r, i) => {
    let score = 0;
    if (r.handle === product.handle || tags.has(`ebay-${r.lid}`)) score = 100;
    else for (const w of words) if (r.keys.includes(w)) score += IDF[w] ?? 0;
    return {r, i, score: score >= MIN_MATCH ? score : 0};
  }).sort((a, b) => b.score - a.score || a.i - b.i);
  const seen = new Set<string>();
  const out: EbayReview[] = [];
  for (const {r} of scored) {
    if (seen.has(r.lid)) continue;
    seen.add(r.lid);
    out.push(strip(r));
    if (out.length >= n) break;
  }
  return out;
}
