import {shelfGroups} from '~/lib/shelf-groups';
import {dropPageParam} from '~/lib/drop-page-param';
import {useEffect, useRef, useState} from 'react';
import {type ShelfCounts, visibleShelves} from '~/lib/shelf-counts';
import {
  Link,
  useRouteLoaderData,
  redirect,
  useLoaderData,
  useSearchParams,
  useNavigate,
} from 'react-router';
import type {Route} from './+types/collections.$handle';
import {shelfText} from '~/lib/pre-order';
import {getPaginationVariables, Analytics} from '@shopify/hydrogen';
import {PaginatedResourceSection} from '~/components/PaginatedResourceSection';
import {redirectIfHandleIsLocalized} from '~/lib/redirect';
import {ProductCard} from '~/components/ProductCard';
import {Breadcrumbs} from '~/components/Breadcrumbs';
import {readType, shelfTypes, type ShelfType} from '~/lib/type-filter';
import {SITE_URL} from '~/lib/constants';
import {SHELVES, SITE, isOwnProduct} from '~/lib/site';
import {CAMPAIGN, campaignShelfRedirect, isCampaignShelf} from '~/lib/campaign';
import {PartsBuilderPromo} from '~/components/PartsBuilderPromo';
import {GuideLinkLine} from '~/components/article/ArticleExtras';
import {guidesForShelf} from '~/lib/article-guides';

/** Shelves that show the parts builder entry (new arrivals = all-beyblades). */
const BUILDER_SHELVES = [
  'all-beyblades',
  'beyblade-x',
  'parts-accessories',
  'beyblade-x-blades',
  'beyblade-x-ratchets',
  'beyblade-x-bits',
];
import {MONEY_FRAGMENT, PRODUCT_ITEM_FRAGMENT} from '~/lib/fragments';
import type {ProductItemFragment} from 'storefrontapi.generated';
import clsx from 'clsx';

export const meta: Route.MetaFunction = ({data}) => {
  // Search title / description from the collection's SEO fields when set
  // (Shopify admin → collection → Search engine listing); the shelf heading
  // on the page keeps collection.title (2026-12-02, Search Console plan).
  const seo = (data?.collection as {seo?: {title?: string | null; description?: string | null} | null} | undefined)?.seo;
  const title = `${seo?.title?.trim() || data?.collection.title || ''} | ${SITE.name}`;
  const description =
    seo?.description?.trim() ||
    data?.collection.description ||
    `Browse ${data?.collection.title} at ${SITE.name}. Japanese Beyblade X, shipped from Japan.`;
  const collectionUrl = `${SITE_URL}/collections/${data?.collection.handle ?? ''}`;
  return [
    {title},
    {name: 'description', content: description},
    // A shelf with no Spin products (e.g. parts-accessories, 2026-11-30) is
    // kept reachable but not indexed; the sitemap leaves it out too.
    ...(data?.emptyShelf ? [{name: 'robots', content: 'noindex, follow'}] : []),
    {property: 'og:title', content: title},
    {property: 'og:description', content: description},
    {property: 'og:type', content: 'website'},
    {property: 'og:url', content: collectionUrl},
    {
      property: 'og:image',
      content: `${SITE_URL}/images/og-home.png`,
    },
    {property: 'og:image:width', content: '1200'},
    {property: 'og:image:height', content: '630'},
    {property: 'og:site_name', content: SITE.name},
    {name: 'twitter:card', content: 'summary_large_image'},
    {name: 'twitter:title', content: title},
    {name: 'twitter:description', content: description},
    {
      'script:ld+json': {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Home',
                item: SITE_URL,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Collections',
                item: `${SITE_URL}/collections`,
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: data?.collection.title ?? 'Collection',
              },
            ],
          },
          {
            '@type': 'CollectionPage',
            name: data?.collection.title,
            description:
              data?.collection.description ||
              `Browse ${data?.collection.title} at ${SITE.name}.`,
            url: collectionUrl,
            isPartOf: {
              '@type': 'WebSite',
              name: SITE.name,
              url: SITE_URL,
            },
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: (data?.collection.products.nodes ?? [])
                .slice(0, 12)
                .map(
                  (
                    product: {handle: string; title: string},
                    index: number,
                  ) => ({
                    '@type': 'ListItem',
                    position: index + 1,
                    name: product.title,
                    url: `${SITE_URL}/products/${product.handle}`,
                  }),
                ),
            },
          },
        ],
      },
    },
  ];
};

const SHOW_TYPE_FILTER = false;

const SORT_OPTIONS = [
  {label: 'Featured', key: 'COLLECTION_DEFAULT', reverse: false},
  {label: 'Lowest price', key: 'PRICE', reverse: false},
  {label: 'Highest price', key: 'PRICE', reverse: true},
  {label: 'Newest', key: 'CREATED', reverse: true},
  {label: 'Best Selling', key: 'BEST_SELLING', reverse: false},
  {label: 'A → Z', key: 'TITLE', reverse: false},
] as const;

type SortOption = (typeof SORT_OPTIONS)[number];

function parseSortParam(sort: string | null): SortOption {
  if (!sort) return SORT_OPTIONS[0];
  const found = SORT_OPTIONS.find(
    (o) => `${o.key}-${o.reverse ? 'desc' : 'asc'}` === sort,
  );
  return found ?? SORT_OPTIONS[0];
}

function sortToParam(option: SortOption): string {
  return `${option.key}-${option.reverse ? 'desc' : 'asc'}`;
}

export async function loader(args: Route.LoaderArgs) {
  // The sale and code shelves, once the campaign is over (before anything else).
  const over = campaignShelfRedirect(args.request, args.params.handle);
  if (over) throw over;
  // The discontinued price-hold shelf is empty. Keep old campaign links useful.
  if (args.params.handle === CAMPAIGN.saleShelf) {
    throw redirect('/collections/' + CAMPAIGN.codeShelf, {status: 302});
  }
  // ?page= is not how this shelf pages: 301 to the URL without it (no duplicate of page 1).
  const dropped = dropPageParam(args.request);
  if (dropped) throw dropped;
  const criticalData = await loadCriticalData(args);
  return criticalData;
}

async function loadCriticalData({context, params, request}: Route.LoaderArgs) {
  const {handle} = params;
  const {storefront} = context;
  const paginationVariables = getPaginationVariables(request, {pageBy: 48});

  if (!handle) {
    throw redirect('/collections');
  }

  // Shared storefront (3 Vault sites): only Spin's own shelves are served.
  // Plus the two campaign shelves (~/lib/campaign), which are not in the menu.
  if (!SHELVES.some((s) => s.handle === handle) && !isCampaignShelf(handle)) {
    throw new Response(`Collection ${handle} not found`, {status: 404});
  }

  const url = new URL(request.url);
  const sortParam = url.searchParams.get('sort');
  const typeParam = url.searchParams.get('type');

  const sortOption = parseSortParam(sortParam);

  // Search & Discovery filters are off, so `filters` on the collection query
  // would be ignored: the type is matched here on the server instead.
  const filters: Array<Record<string, unknown>> = [];

  // Shared storefront: the shelf collection can also hold products of the
  // other Vault sites, and Shopify ignores product filters here (Search &
  // Discovery filters are off). So the shelf is read in full on the server,
  // narrowed to Spin products, and paged here — page size and "more" are
  // counted on Spin products only (not 12 mixed products filtered down).
  const all: ProductItemFragment[] = [];
  // Spin products on the shelf before the type filter: 0 means the shelf
  // itself is empty (noindex, and left out of the sitemap).
  let ownTotal = 0;
  let collection: ShelfCollection | null = null;
  let after: string | null = null;
  for (let i = 0; i < MAX_SHELF_PAGES; i++) {
    const res: {collection: ShelfQueryCollection | null} =
      await storefront.query(COLLECTION_QUERY, {
        variables: {
          handle,
          sortKey: sortOption.key,
          reverse: sortOption.reverse,
          filters: filters.length > 0 ? filters : undefined,
          first: 250,
          endCursor: after,
        },
        cache: storefront.CacheShort(),
      });
    if (!res.collection) break;
    collection ??= res.collection;
    ownTotal += res.collection.products.nodes.filter(isOwnProduct).length;
    all.push(...res.collection.products.nodes.filter(isOwnProduct));
    if (!res.collection.products.pageInfo.hasNextPage) break;
    after = res.collection.products.pageInfo.endCursor ?? null;
  }

  if (!collection) {
    throw new Response(`Collection ${handle} not found`, {status: 404});
  }

  redirectIfHandleIsLocalized(request, {handle, data: collection});

  // Owner pause (2026-12-29): incomplete type data would hide valid products.
  // An empty list also makes previously shared ?type= links show the whole shelf.
  const types: ShelfType[] = SHOW_TYPE_FILTER
    ? shelfTypes(all.map((p) => p.beybladeType?.value))
    : [];
  const asked = readType(typeParam);
  const typeFilter = asked && types.includes(asked) ? asked : null;
  const byType = typeFilter
    ? all.filter((p) => readType(p.beybladeType?.value) === typeFilter)
    : all;

  const stockOnly = url.searchParams.get('stock') === '1';
  const list = stockOnly ? byType.filter((p) => p.availableForSale) : byType;
  const page = pageOf(list, paginationVariables);
  // A cursor past the end (e.g. ?cursor=o999) is a soft 404 for Google
  // (2026-12-02 audit): answer 404 like Card's ?page= does.
  if (
    page.nodes.length === 0 &&
    list.length > 0 &&
    new URL(request.url).searchParams.has('cursor')
  ) {
    throw new Response('Not found', {status: 404});
  }

  return {
    collection: {
      ...collection,
      description: shelfText(handle, collection.description),
      seo: collection.seo && {
        ...collection.seo,
        description: collection.seo.description
          ? shelfText(handle, collection.seo.description)
          : collection.seo.description,
      },
      products: page,
    },
    emptyShelf: ownTotal === 0,
    types,
    activeType: typeFilter,
    stockOnly,
    resultCount: list.length,
  };
}

const MAX_SHELF_PAGES = 8; // 2,000 products per shelf, far above the catalog
const PAGE_BY = 48; // 2026-12-02: 12 → 48 (crawl depth; matches getPaginationVariables)

type ShelfQueryCollection = {
  id: string;
  handle: string;
  title: string;
  description: string;
  seo?: {title?: string | null; description?: string | null} | null;
  products: {
    nodes: ProductItemFragment[];
    pageInfo: {hasNextPage: boolean; endCursor?: string | null};
  };
};
type ShelfCollection = Omit<ShelfQueryCollection, 'products'>;

/**
 * One page of the Spin-only list, in the connection shape Hydrogen's
 * <Pagination> expects. Cursors are offsets ("o24").
 */
function pageOf(
  list: ProductItemFragment[],
  vars: ReturnType<typeof getPaginationVariables>,
) {
  const offset = (c: unknown) => {
    const m = /^o(\d+)$/.exec(typeof c === 'string' ? c : '');
    return m ? Number(m[1]) : null;
  };
  let start = 0;
  if ('endCursor' in vars && offset(vars.endCursor) !== null) {
    start = offset(vars.endCursor)!;
  } else if ('startCursor' in vars && offset(vars.startCursor) !== null) {
    start = Math.max(0, offset(vars.startCursor)! - PAGE_BY);
  }
  start = Math.min(start, list.length);
  const end = Math.min(start + PAGE_BY, list.length);
  return {
    nodes: list.slice(start, end),
    pageInfo: {
      hasPreviousPage: start > 0,
      hasNextPage: end < list.length,
      startCursor: `o${start}`,
      endCursor: `o${end}`,
    },
  };
}

function ViewChoice({rows, onChange}: {rows: boolean; onChange: (next: boolean) => void}) {
  return (
    <div className="sv-view" role="group" aria-label="Product layout">
      {[false, true].map((list) => (
        <button
          key={list ? 'rows' : 'grid'}
          type="button"
          aria-label={list ? 'List view' : 'Grid view'}
          aria-pressed={list === rows}
          onClick={() => onChange(list)}
        >
          <svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden="true">
            {list ? <path d="M1 2h4v4H1zm6 1h12v2H7zM1 8h4v4H1zm6 1h12v2H7zM1 14h4v4H1zm6 1h12v2H7z" /> : <path d="M1 1h8v8H1zm10 0h8v8h-8zM1 11h8v8H1zm10 0h8v8h-8z" />}
          </svg>
        </button>
      ))}
    </div>
  );
}

export default function Collection() {
  const [rows, setRows] = useState(false);
  const related = useRef<HTMLElement>(null);
  const {collection, types, activeType, stockOnly, resultCount} = useLoaderData<typeof loader>();
  useEffect(() => {
    const rail = related.current;
    const selected = rail?.querySelector<HTMLElement>('[aria-current="page"]');
    if (rail && selected && rail.scrollWidth > rail.clientWidth) {
      const offset = selected.getBoundingClientRect().left - rail.getBoundingClientRect().left;
      rail.scrollLeft += offset - (rail.clientWidth - selected.offsetWidth) / 2;
    }
  }, [collection.handle]);
  const shelfInfo = SHELVES.find((sh) => sh.handle === collection.handle);
  const root = useRouteLoaderData<{shelfCounts?: ShelfCounts | null; partsReady?: boolean}>('root');
  const groups = shelfGroups(visibleShelves(root?.shelfCounts));
  const siblings = groups.find((g) => g.items.some((s) => s.handle === collection.handle))?.items;
  const showBuilder =
    root?.partsReady === true && BUILDER_SHELVES.includes(collection.handle);

  return (
    <div className="sv-shelf mx-auto max-w-[1200px] px-4 pb-10 pt-[18px] md:px-10" data-layout={rows ? 'list' : 'grid'}>
      <Breadcrumbs
        className="sv-trail mb-4 md:mb-6"
        items={[{label: 'Home', href: '/'}, {label: collection.title}]}
      />

      <div className="sv-catalog">
        <div className="sv-heading">
          <h1>{collection.title}</h1>
          <ViewChoice rows={rows} onChange={setRows} />
        </div>
        {siblings && siblings.length > 1 && (
          <nav ref={related} aria-label="Related categories" className="spin-pills">
            {siblings.map(({handle, name}) => (
              <Link key={handle} aria-current={handle === collection.handle ? 'page' : undefined} to={'/collections/' + handle}>
                {name}
              </Link>
            ))}
          </nav>
        )}
      </div>
      <FilterBar types={types} activeType={activeType} stockOnly={stockOnly} count={resultCount} />
      {collection.products.nodes.length === 0 && (
        <EmptyShelf current={collection.handle} filtered={stockOnly || activeType !== null} />
      )}

      {/* Product Grid */}
      <PaginatedResourceSection<ProductItemFragment>
        connection={collection.products}
        resourcesClassName="sv-items grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-4 lg:grid-cols-4"
      >
        {({node: product, index}) => (
          <ProductCard
            key={product.id}
            product={product}
            loading={index < 8 ? 'eager' : 'lazy'}
          />
        )}
      </PaginatedResourceSection>

      <div className="mt-6">
        {showBuilder && <PartsBuilderPromo variant="strip" showcase={[]} />}
        {(collection.description || shelfInfo?.description) && (
          <p className="max-w-2xl text-sm">{collection.description || shelfInfo?.description}</p>
        )}
        {guidesForShelf(collection.handle).map((g) => (
          <GuideLinkLine key={g.handle} guide={g} from="guide_from_shelf" className="mt-2" />
        ))}
      </div>
      <Analytics.CollectionView
        data={{
          collection: {
            id: collection.id,
            handle: collection.handle,
          },
        }}
      />
    </div>
  );
}

/** Shown when a shelf (or a type filter on it) has no products. */
function EmptyShelf({current, filtered}: {current: string; filtered: boolean}) {
  const root = useRouteLoaderData('root') as
    | {shelfCounts?: ShelfCounts | null}
    | undefined;
  const others = visibleShelves(root?.shelfCounts).filter(
    (s) => s.handle !== current,
  );
  return (
    <div className="rounded-[4px] border border-vault-700 bg-white px-5 py-8 text-center">
      <p className="m-0 text-base font-semibold text-chrome-200">
        {filtered
          ? 'No products match these filters.'
          : 'Nothing on this shelf right now.'}
      </p>
      <p className="mb-4 mt-1 text-sm text-chrome-400">
        {filtered ? (
          <Link to={`/collections/${current}`} className="text-holo-500 hover:underline">
            Clear filters
          </Link>
        ) : (
          'New items are added often. Try another shelf:'
        )}
      </p>
      <ul className="m-0 flex list-none flex-wrap justify-center gap-2 p-0">
        {others.map((s) => (
          <li key={s.handle}>
            <Link
              to={`/collections/${s.handle}`}
              prefetch="intent"
              className="inline-block rounded-[4px] border border-vault-700 px-3 py-1 text-sm text-chrome-300 hover:border-holo-500"
            >
              {s.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FilterBar({
  types,
  activeType,
  stockOnly,
  count,
}: {
  stockOnly: boolean;
  count: number;
  types: ShelfType[];
  activeType: ShelfType | null;
}) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const activeSort = searchParams.get('sort');

  function setParam(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams);
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    if (!SHOW_TYPE_FILTER) params.delete('type');
    params.delete('cursor');
    params.delete('direction');
    void navigate(`?${params.toString()}`, {preventScrollReset: true});
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-vault-700 spin-tools">
      <span className="text-sm font-semibold" role="status">{count} {count === 1 ? 'item' : 'items'}</span>
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={stockOnly} onChange={(e) => setParam('stock', e.target.checked ? '1' : null)} />
        In stock
      </label>
      {/* Type Filter Chips (~/lib/type-filter) */}
      {types.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter by type"
        >
          <span className="text-chrome-400 text-sm font-heading mr-1">Type</span>
          <button
            aria-pressed={!activeType}
            onClick={() => setParam('type', null)}
            className={clsx(
              'min-h-[44px] text-sm font-heading px-3 rounded-[4px] border transition-all',
              !activeType
                ? 'border-silver-400/40 bg-silver-400/10 text-silver-400'
                : 'border-vault-600 text-chrome-500 hover:border-vault-500 hover:text-chrome-300',
            )}
          >
            All
          </button>
          {types.map((type) => {
            const isActive = activeType === type;
            return (
              <button
                key={type}
                aria-pressed={isActive}
                onClick={() => setParam('type', isActive ? null : type)}
                className={clsx(
                  'min-h-[44px] text-sm font-heading px-3 rounded-[4px] border transition-all',
                  isActive
                    ? 'border-holo-500 bg-holo-50 text-holo-600'
                    : 'border-vault-600 text-chrome-500 hover:border-vault-500 hover:text-chrome-300',
                )}
              >
                {type}
              </button>
            );
          })}
        </div>
      )}

      {/* Sort Dropdown */}
      <div className="flex items-center gap-2 sm:ml-auto">
        <label
          htmlFor="collection-sort"
          className="text-chrome-400 text-sm font-heading"
        >
          Sort
        </label>
        <select
          id="collection-sort"
          value={activeSort || sortToParam(SORT_OPTIONS[0])}
          onChange={(e) => {
            const val = e.target.value;
            setParam('sort', val === sortToParam(SORT_OPTIONS[0]) ? null : val);
          }}
          className="bg-vault-800 border border-vault-600 rounded-[4px] h-11 px-3 text-base text-chrome-300 font-heading focus:outline-none focus:border-silver-400/50 transition-colors cursor-pointer"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={sortToParam(option)} value={sortToParam(option)}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

const COLLECTION_QUERY = `#graphql
  ${MONEY_FRAGMENT}
  ${PRODUCT_ITEM_FRAGMENT}
  query Collection(
    $handle: String!
    $country: CountryCode
    $language: LanguageCode
    $first: Int
    $last: Int
    $startCursor: String
    $endCursor: String
    $sortKey: ProductCollectionSortKeys
    $reverse: Boolean
    $filters: [ProductFilter!]
  ) @inContext(country: $country, language: $language) {
    collection(handle: $handle) {
      id
      handle
      title
      description
      seo {
        title
        description
      }
      products(
        first: $first,
        last: $last,
        before: $startCursor,
        after: $endCursor,
        sortKey: $sortKey,
        reverse: $reverse,
        filters: $filters
      ) {
        nodes {
          ...ProductItem
        }
        pageInfo {
          hasPreviousPage
          hasNextPage
          endCursor
          startCursor
        }
      }
    }
  }
` as const;
