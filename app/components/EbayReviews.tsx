import {useEffect, useRef, useState} from 'react';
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

/** Fixed-size photo frame: the picture is cropped to fill it (owner 12-27: same size boxes). */
function Photo({
  photo,
  className,
  width,
  eager = false,
}: {
  photo: EbayReview['photos'][number];
  className: string;
  /** rendered CSS width, for the CDN size */
  width: number;
  eager?: boolean;
}) {
  return (
    <a
      href={cdnImage(photo.u, 1200)}
      target="_blank"
      rel="noopener noreferrer"
      className={`block shrink-0 overflow-hidden rounded-[3px] border border-vault-700 bg-vault-950 ${className}`}
    >
      <img
        src={cdnImage(photo.u, width * 2, true)}
        width={width}
        height={width}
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
    <p className="m-0 truncate text-[12.5px] text-chrome-400">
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

/**
 * Only for items we sell in this store, with our own product title. The line
 * is always there (empty when there is no item) so every card is as tall.
 */
function ItemLine({review}: {review: EbayReview}) {
  return (
    <p className="m-0 min-h-[1.5em] truncate text-[12.5px] text-chrome-400">
      {review.item && review.handle ? (
        <>
          Item:{' '}
          <Link
            to={`/products/${review.handle}`}
            className="font-semibold text-holo-500 hover:underline"
            title={review.item}
          >
            {review.item}
          </Link>
        </>
      ) : null}
    </p>
  );
}

/**
 * The buyer's text cut to a fixed number of lines (the box keeps that height
 * even for short texts), with Read more / Show less when it is longer.
 * The text itself is never changed.
 */
function ClampedText({text, lines, className}: {text: string; lines: 3 | 5; className: string}) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const ref = useRef<HTMLQuoteElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !open) setLong(el.scrollHeight > el.clientHeight + 2);
  }, [text, open]);
  const clamp = lines === 5 ? 'line-clamp-5 min-h-[5lh]' : 'line-clamp-3 min-h-[3lh]';
  return (
    <div className="flex flex-col items-start gap-1">
      <blockquote
        ref={ref}
        className={`m-0 w-full whitespace-pre-line break-words ${className} ${open ? (lines === 5 ? 'min-h-[5lh]' : 'min-h-[3lh]') : clamp}`}
      >
        {text}
      </blockquote>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`text-[12.5px] font-semibold text-holo-500 hover:underline ${long || open ? '' : 'invisible'}`}
        aria-expanded={open}
        tabIndex={long || open ? 0 : -1}
      >
        {open ? 'Show less' : 'Read more'}
      </button>
    </div>
  );
}

/**
 * Full card (/reviews and the home page): one cover photo in a fixed 4:3
 * frame, a fixed row for the other photos, the text cut to 5 lines, then who /
 * when / which item. Cards in a row are the same height.
 */
export function EbayReviewCard({review}: {review: EbayReview}) {
  const [cover, ...rest] = review.photos;
  const shown = rest.slice(0, 4);
  const more = rest.length - shown.length;
  return (
    <article className="flex h-full flex-col gap-2.5 rounded-[4px] border border-vault-700 bg-white p-3.5">
      <Photo photo={cover} width={360} className="aspect-[4/3] w-full" />
      <div className="flex h-11 items-center gap-1.5">
        {shown.map((p) => (
          <Photo key={p.u} photo={p} width={44} className="h-11 w-11" />
        ))}
        {more > 0 && <span className="text-[12px] text-chrome-400">+{more}</span>}
      </div>
      <ClampedText text={review.text} lines={5} className="text-[14.5px] leading-[1.5] text-chrome-200" />
      <div className="mt-auto flex flex-col gap-1">
        <Byline review={review} />
        <ItemLine review={review} />
      </div>
    </article>
  );
}

/** Small card for the product page: one photo beside the text (3 lines). */
function EbayReviewCompact({review}: {review: EbayReview}) {
  const extra = review.photos.length - 1;
  return (
    <article className="flex gap-3 rounded-[4px] border border-vault-700 bg-white p-2.5">
      <div className="flex w-[72px] shrink-0 flex-col items-center gap-1">
        <Photo photo={review.photos[0]} width={72} className="h-[72px] w-[72px]" />
        <span className={`text-[11px] text-chrome-400 ${extra > 0 ? '' : 'invisible'}`}>
          +{Math.max(extra, 0)} photo{extra === 1 ? '' : 's'}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <ClampedText text={review.text} lines={3} className="text-[13.5px] leading-[1.4] text-chrome-200" />
        <Byline review={review} />
        <p className="m-0 min-h-[1.5em] truncate text-[12px] text-chrome-400" title={review.item ?? undefined}>
          {review.item ? `Item: ${review.item}` : null}
        </p>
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
      <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {reviews.map((r) => (
          <EbayReviewCard key={r.id} review={r} />
        ))}
      </div>
    </section>
  );
}
