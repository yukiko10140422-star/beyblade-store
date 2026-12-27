import {Link} from 'react-router';
import {
  EBAY_FEEDBACK_ACCOUNTS,
  cdnImage,
  feedbackUrl,
  reviewMonth,
  type EbayReview,
} from '~/lib/ebay-reviews';

/**
 * eBay photo reviews (owner 2026-12-27). The text is shown exactly as the
 * buyer wrote it on eBay. Photos are lazy-loaded small CDN copies.
 * Deliberately no Review / AggregateRating markup (see ~/lib/ebay-reviews).
 */
export const EBAY_REVIEWS_TITLE = 'Reviews we received on eBay';

export function EbayReviewsNote({className = ''}: {className?: string}) {
  return (
    <p className={`m-0 text-[13px] text-chrome-400 ${className}`}>
      Photo reviews that buyers left for our eBay stores (
      {EBAY_FEEDBACK_ACCOUNTS.map((a, i) => (
        <span key={a.name}>
          {i > 0 && ', '}
          <a
            href={a.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-holo-500 hover:underline"
          >
            {a.name}
          </a>
        </span>
      ))}
      ). Shown as written on eBay. Names are masked by eBay.
    </p>
  );
}

function Photo({
  photo,
  size,
  eager = false,
}: {
  photo: EbayReview['photos'][number];
  size: number;
  eager?: boolean;
}) {
  return (
    <a
      href={cdnImage(photo.u, 1200)}
      target="_blank"
      rel="noopener noreferrer"
      className="block shrink-0 overflow-hidden rounded-[3px] border border-vault-700"
      style={{width: size, height: size}}
    >
      <img
        src={cdnImage(photo.u, size * 2, true)}
        width={size}
        height={size}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        alt="Sent by the buyer with the eBay review"
        className="block h-full w-full object-cover"
      />
    </a>
  );
}

function Byline({review}: {review: EbayReview}) {
  return (
    <p className="m-0 text-[12.5px] text-chrome-400">
      {review.user}
      {review.userScore != null && ` (${review.userScore})`} ·{' '}
      {reviewMonth(review.date)} ·{' '}
      <a
        href={feedbackUrl(review.acct)}
        target="_blank"
        rel="noopener noreferrer"
        className="hover:text-holo-500 hover:underline"
      >
        eBay ({review.acct})
      </a>
    </p>
  );
}

/** Only for items we sell in this store, with our own product title. */
function ItemLine({review}: {review: EbayReview}) {
  if (!review.item || !review.handle) return null;
  return (
    <p className="m-0 text-[12.5px] text-chrome-400">
      Item:{' '}
      <Link
        to={`/products/${review.handle}`}
        className="font-semibold text-holo-500 hover:underline"
      >
        {review.item}
      </Link>
    </p>
  );
}

/** Full card: all photos, the text, who and when, which item. */
export function EbayReviewCard({review}: {review: EbayReview}) {
  return (
    <article className="flex flex-col gap-2.5 rounded-[4px] border border-vault-700 bg-white p-3.5">
      <div className="flex flex-wrap gap-2">
        {review.photos.map((p) => (
          <Photo key={p.u} photo={p} size={96} />
        ))}
      </div>
      <blockquote className="m-0 whitespace-pre-line break-words text-[14.5px] leading-relaxed text-chrome-200">
        {review.text}
      </blockquote>
      <Byline review={review} />
      <ItemLine review={review} />
    </article>
  );
}

/** Small card for the product page: one photo beside the text. */
function EbayReviewCompact({review}: {review: EbayReview}) {
  const extra = review.photos.length - 1;
  return (
    <article className="flex gap-3 rounded-[4px] border border-vault-700 bg-white p-2.5">
      <div className="flex flex-col items-center gap-1">
        <Photo photo={review.photos[0]} size={72} />
        {extra > 0 && (
          <span className="text-[11px] text-chrome-400">+{extra} photo{extra > 1 ? 's' : ''}</span>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <blockquote className="m-0 whitespace-pre-line break-words text-[13.5px] leading-snug text-chrome-200">
          {review.text}
        </blockquote>
        <Byline review={review} />
        {review.item && (
          <p className="m-0 truncate text-[12px] text-chrome-400" title={review.item}>
            Item: {review.item}
          </p>
        )}
      </div>
    </article>
  );
}

function MoreLink({total}: {total: number}) {
  return (
    <Link
      to="/reviews"
      className="text-sm font-semibold text-holo-500 underline-offset-2 hover:text-holo-600 hover:underline"
    >
      See all {total} photo reviews
    </Link>
  );
}

/** Product page block, under Add to cart. */
export function ProductEbayReviews({
  reviews,
  total,
}: {
  reviews: EbayReview[];
  total: number;
}) {
  if (!reviews.length) return null;
  return (
    <section className="flex flex-col gap-2.5 border-t border-vault-700 pt-3.5">
      <h2 className="m-0 text-base font-bold text-chrome-200">{EBAY_REVIEWS_TITLE}</h2>
      <EbayReviewsNote />
      {reviews.map((r) => (
        <EbayReviewCompact key={r.id} review={r} />
      ))}
      <MoreLink total={total} />
    </section>
  );
}

/** Home page row. */
export function HomeEbayReviews({
  reviews,
  total,
}: {
  reviews: EbayReview[];
  total: number;
}) {
  if (!reviews.length) return null;
  return (
    <section className="mx-auto max-w-[1200px] px-4 pb-7 md:px-10">
      <div className="mb-3 flex flex-col gap-1 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-xl font-bold text-chrome-200">{EBAY_REVIEWS_TITLE}</h2>
          <EbayReviewsNote />
        </div>
        <MoreLink total={total} />
      </div>
      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {reviews.map((r) => (
          <EbayReviewCard key={r.id} review={r} />
        ))}
      </div>
    </section>
  );
}
