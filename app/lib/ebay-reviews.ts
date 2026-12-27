/**
 * Photo reviews we received on eBay (Positive only, owner 2026-12-27).
 * The text is the buyer's own words, unedited. Names are eBay's masked IDs.
 * Data: app/data/ebay-reviews.json, built by tokyo-vaults/data/reviews-1227/build-data.mjs.
 * Photos are copies on our Shopify CDN (not hot-linked to eBay).
 * No Review / AggregateRating structured data: these reviews come from
 * another site, and Google does not allow marking them up as our own.
 */
export type EbayReviewPhoto = {u: string; w: number; h: number};
export type EbayReview = {
  id: string;
  acct: string;
  date: string;
  user: string;
  userScore: number | null;
  text: string;
  /** Our product title, only when the item is sold in this store; else null. */
  item: string | null;
  lid: string;
  handle: string | null;
  photos: EbayReviewPhoto[];
};

/** Our eBay stores and their public feedback pages. */
export const EBAY_FEEDBACK_ACCOUNTS = [
  {name: 'ninjapon', url: 'https://www.ebay.com/fdbk/feedback_profile/ninjapon'},
  {name: 'tokyospinvault', url: 'https://www.ebay.com/fdbk/feedback_profile/tokyospinvault'},
] as const;

export function feedbackUrl(acct: string): string {
  return (
    EBAY_FEEDBACK_ACCOUNTS.find((a) => a.name === acct)?.url ??
    EBAY_FEEDBACK_ACCOUNTS[0].url
  );
}

/** Shopify CDN resize (square crop for thumbnails). */
export function cdnImage(u: string, width: number, square = false): string {
  const url = new URL(u);
  url.searchParams.set('width', String(width));
  if (square) {
    url.searchParams.set('height', String(width));
    url.searchParams.set('crop', 'center');
  }
  return url.toString();
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-12-27" -> "Dec 2026" */
export function reviewMonth(date: string): string {
  const [y, m] = date.split('-');
  const i = Number(m) - 1;
  return MONTHS[i] ? `${MONTHS[i]} ${y}` : y;
}
