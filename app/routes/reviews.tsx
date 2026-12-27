import {Link, useLoaderData} from 'react-router';
import type {Route} from './+types/reviews';
import {Breadcrumbs} from '~/components/Breadcrumbs';
import {
  EBAY_REVIEWS_TITLE,
  EbayReviewCard,
  EbayReviewsNote,
} from '~/components/EbayReviews';
import {reviewsPage} from '~/lib/ebay-reviews.server';
import {SITE} from '~/lib/site';

/**
 * /reviews — every eBay photo review for this store, 24 per page (?page=N).
 * No Review / AggregateRating structured data (see ~/lib/ebay-reviews).
 */
export const meta: Route.MetaFunction = ({data}) => {
  const page = data?.page ?? 1;
  return [
    {
      title: `${EBAY_REVIEWS_TITLE}${page > 1 ? ` (page ${page})` : ''} | ${SITE.name}`,
    },
    {
      name: 'description',
      content: `Photo reviews that buyers left for our eBay stores, shown as written on eBay. ${data?.total ?? ''} reviews with photos.`.trim(),
    },
  ];
};

export function loader({request}: Route.LoaderArgs) {
  const raw = new URL(request.url).searchParams.get('page');
  const page = raw == null ? 1 : Number(raw);
  const result = reviewsPage(page);
  if (!result) throw new Response('Not found', {status: 404});
  return result;
}

export default function Reviews() {
  const {reviews, page, pages, total} = useLoaderData<typeof loader>();
  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-14 pt-[18px] md:px-10">
      <Breadcrumbs
        className="mb-5"
        items={[{label: 'Home', href: '/'}, {label: 'Reviews'}]}
      />
      <h1 className="m-0 text-[24px] font-bold text-chrome-200 md:text-[30px]">
        {EBAY_REVIEWS_TITLE}
      </h1>
      <p className="mb-1 mt-3 text-[15px] text-chrome-300">
        {total} reviews with photos{pages > 1 ? ` · page ${page} of ${pages}` : ''}.
      </p>
      <EbayReviewsNote />
      <div className="mt-6 grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {reviews.map((r) => (
          <EbayReviewCard key={r.id} review={r} />
        ))}
      </div>
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-8 flex flex-wrap items-center justify-center gap-2 text-sm">
          {page > 1 && (
            <PageLink to={page === 2 ? '/reviews' : `/reviews?page=${page - 1}`} label="Previous" />
          )}
          {Array.from({length: pages}, (_, i) => i + 1).map((n) =>
            n === page ? (
              <span
                key={n}
                aria-current="page"
                className="rounded-[4px] border border-holo-500 px-3 py-1.5 font-bold text-chrome-200"
              >
                {n}
              </span>
            ) : (
              <PageLink key={n} to={n === 1 ? '/reviews' : `/reviews?page=${n}`} label={String(n)} />
            ),
          )}
          {page < pages && <PageLink to={`/reviews?page=${page + 1}`} label="Next" />}
        </nav>
      )}
    </div>
  );
}

function PageLink({to, label}: {to: string; label: string}) {
  return (
    <Link
      to={to}
      className="rounded-[4px] border border-vault-700 bg-white px-3 py-1.5 text-chrome-200 hover:border-holo-500 hover:text-holo-500"
    >
      {label}
    </Link>
  );
}
