import {Link, useLoaderData, useRouteLoaderData} from 'react-router';
import type {Route} from './+types/search';
import {getPaginationVariables, Analytics} from '@shopify/hydrogen';
import {SearchForm} from '~/components/SearchForm';
import {SearchResults} from '~/components/SearchResults';
import {type ShelfCounts, visibleShelves} from '~/lib/shelf-counts';
import {
  type RegularSearchReturn,
  type PredictiveSearchReturn,
  getEmptyPredictiveSearchResult,
} from '~/lib/search';
import {SearchEmpty} from '~/components/SearchEmpty';
import {correctSearch, vocabulary} from '~/lib/search-correct';
import {HASBRO_NAMES, hasbroSearch} from '~/lib/search-help';
import type {
  RegularSearchQuery,
  PredictiveSearchQuery,
} from 'storefrontapi.generated';
import {
  PARTS_BUILDER,
  SHELVES,
  SITE,
  isOwnBlog,
  isOwnPage,
  isOwnProduct,
  scopedSearchQuery,
  searchProductQueries,
  PART_SEARCH_LIMIT,
} from '~/lib/site';

export const meta: Route.MetaFunction = () => {
  return [{title: `Search | ${SITE.name}`}];
};

export async function loader({request, context}: Route.LoaderArgs) {
  const url = new URL(request.url);
  const isPredictive = url.searchParams.has('predictive');
  const searchPromise: Promise<PredictiveSearchReturn | RegularSearchReturn> =
    isPredictive
      ? predictiveSearch({request, context})
      : regularSearch({request, context});

  // IMPORTANT: .catch() returns a NEW promise. We must use the caught version,
  // otherwise the original rejected promise is awaited and throws.
  const searchResult = await searchPromise.catch(
    (error: Error): RegularSearchReturn => {
      console.error(error);
      return {
        type: 'regular' as const,
        term: '',
        result: {total: 0, items: {} as RegularSearchReturn['result']['items']},
        error: error.message,
      };
    },
  );

  return searchResult;
}

/**
 * Renders the /search route
 */
export default function SearchPage() {
  const data = useLoaderData<typeof loader>();
  const root = useRouteLoaderData<{shelfCounts?: ShelfCounts | null}>('root');
  if (data.type === 'predictive') return null;
  const {term, result, error, help} = data;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 md:py-16">
      <h1 className="font-heading text-2xl md:text-3xl text-silver-metallic mb-8">
        Search
      </h1>
      <SearchForm>
        {({inputRef}) => (
          <div className="flex gap-3 max-w-xl mb-10">
            <input
              defaultValue={term}
              name="q"
              placeholder="Search blades, parts, series..."
              ref={inputRef}
              type="search"
              className="min-w-0 flex-1 bg-vault-800 border border-vault-600 rounded-[4px] px-4 py-3 text-sm text-chrome-200 placeholder:text-chrome-600 focus:outline-none focus:border-silver-400/50 focus:ring-1 focus:ring-silver-400/20 transition-all"
            />
            <button
              type="submit"
              className="shrink-0 bg-silver-500 hover:bg-silver-400 text-white font-heading text-xs px-4 sm:px-6 py-3 rounded-[4px] transition-all"
            >
              Search
            </button>
          </div>
        )}
      </SearchForm>
      {error && <p className="text-danger-500 text-sm mb-4">{error}</p>}
      {help && (
        <p role="status" className="mb-6 text-[15px] text-chrome-300">
          {help.kind === 'hasbro' ? (
            <>
              {help.from} is Hasbro’s name for{' '}
              <b className="font-semibold text-chrome-200">{help.to}</b>. These
              are the Takara Tomy versions.
            </>
          ) : (
            <>
              Nothing matches &ldquo;{term}&rdquo;. Did you mean{' '}
              <Link
                to={`/search?q=${encodeURIComponent(help.to)}`}
                className="font-semibold text-holo-500 underline underline-offset-2"
              >
                {help.to}
              </Link>
              ? Showing those results.
            </>
          )}
        </p>
      )}
      {!term || !result?.total ? (
        <div className="text-chrome-500 text-sm">
          {term ? (
            <SearchEmpty
              term={term}
              examples={['Wizard Rod', '3-60', 'BX-35', 'launcher']}
              links={[
                ...visibleShelves(root?.shelfCounts).map((s) => ({
                  to: `/collections/${s.handle}`,
                  label: s.title,
                })),
                {to: PARTS_BUILDER.path, label: PARTS_BUILDER.title},
              ]}
            />
          ) : (
            <p>Search by name or model number (BX-, UX-, CX-)</p>
          )}
        </div>
      ) : (
        <SearchResults result={result} term={term}>
          {({articles, pages, products, parts, term}) => (
            <div className="space-y-12">
              <SearchResults.Products products={products} term={term} />
              <SearchResults.Parts parts={parts} term={term} />
              <SearchResults.Pages pages={pages} term={term} />
              <SearchResults.Articles articles={articles} term={term} />
            </div>
          )}
        </SearchResults>
      )}
      <Analytics.SearchView data={{searchTerm: term, searchResults: result}} />
    </div>
  );
}

/**
 * Regular search query and fragments
 * (adjust as needed)
 */
const SEARCH_PRODUCT_FRAGMENT = `#graphql
  fragment SearchProduct on Product {
    __typename
    handle
    id
    tags
    publishedAt
    title
    trackingParameters
    vendor
    priceRange {
      minVariantPrice {
        amount
        currencyCode
      }
      maxVariantPrice {
        amount
        currencyCode
      }
    }
    selectedOrFirstAvailableVariant(
      selectedOptions: []
      ignoreUnknownOptions: true
      caseInsensitiveMatch: true
    ) {
      id
      image {
        url
        altText
        width
        height
      }
      price {
        amount
        currencyCode
      }
      compareAtPrice {
        amount
        currencyCode
      }
      selectedOptions {
        name
        value
      }
      product {
        handle
        title
      }
    }
  }
` as const;

const SEARCH_PAGE_FRAGMENT = `#graphql
  fragment SearchPage on Page {
     __typename
     handle
    id
    title
    trackingParameters
  }
` as const;

const SEARCH_ARTICLE_FRAGMENT = `#graphql
  fragment SearchArticle on Article {
    __typename
    handle
    blog {
      handle
    }
    id
    title
    trackingParameters
  }
` as const;

const PAGE_INFO_FRAGMENT = `#graphql
  fragment PageInfoFragment on PageInfo {
    hasNextPage
    hasPreviousPage
    startCursor
    endCursor
  }
` as const;

// NOTE: https://shopify.dev/docs/api/storefront/latest/queries/search
export const SEARCH_QUERY = `#graphql
  query RegularSearch(
    $country: CountryCode
    $endCursor: String
    $first: Int
    $language: LanguageCode
    $last: Int
    $term: String!
    $productQuery: String!
    $partsQuery: String!
    $partsLimit: Int!
    $startCursor: String
  ) @inContext(country: $country, language: $language) {
    articles: search(
      query: $term,
      types: [ARTICLE],
      first: $first,
    ) {
      nodes {
        ...on Article {
          ...SearchArticle
        }
      }
    }
    pages: search(
      query: $term,
      types: [PAGE],
      first: $first,
    ) {
      nodes {
        ...on Page {
          ...SearchPage
        }
      }
    }
    products: products(
      after: $endCursor,
      before: $startCursor,
      first: $first,
      last: $last,
      query: $productQuery,
      sortKey: RELEVANCE,
    ) {
      nodes {
        ...on Product {
          ...SearchProduct
        }
      }
      pageInfo {
        ...PageInfoFragment
      }
    }
    parts: products(
      first: $partsLimit,
      query: $partsQuery,
      sortKey: RELEVANCE,
    ) {
      nodes {
        ...on Product {
          ...SearchProduct
        }
      }
    }
  }
  ${SEARCH_PRODUCT_FRAGMENT}
  ${SEARCH_PAGE_FRAGMENT}
  ${SEARCH_ARTICLE_FRAGMENT}
  ${PAGE_INFO_FRAGMENT}
` as const;

/**
 * Regular search fetcher
 */
async function regularSearch(
  args: Pick<Route.LoaderArgs, 'request' | 'context'>,
): Promise<RegularSearchReturn> {
  const term = String(new URL(args.request.url).searchParams.get('q') || '');
  // Hasbro's name for a Bey: search the Takara Tomy name (2026-12-26).
  const hasbro = hasbroSearch(term);
  if (hasbro) {
    return {
      ...(await searchFor(args, hasbro.term)),
      term,
      help: {kind: 'hasbro', from: hasbro.from, to: hasbro.to},
    };
  }
  const found = await searchFor(args, term);
  const {products, parts} = found.result.items;
  if (!term.trim() || products.nodes.length || parts.nodes.length) return found;
  // No product: try the closest known names, and say so.
  const to = correctSearch(term, await knownWords(args.context.storefront));
  if (!to) return found;
  const again = await searchFor(args, to);
  const some =
    again.result.items.products.nodes.length ||
    again.result.items.parts.nodes.length;
  return some ? {...again, term, help: {kind: 'spelling', to}} : found;
}

/** Names of the parts on sale, plus words of the catalog. */
async function knownWords(
  storefront: Route.LoaderArgs['context']['storefront'],
): Promise<string[]> {
  try {
    const parts = await Promise.all(
      PARTS_BUILDER.parts.map((p) =>
        storefront.query(PART_NAMES_QUERY, {
          variables: {handle: p.handle},
          cache: storefront.CacheLong(),
        }),
      ),
    );
    return vocabulary([
      ...parts.flatMap(({product}) =>
        (product?.options ?? []).flatMap((o) =>
          o.optionValues.map((v) => v.name),
        ),
      ),
      ...Object.values(HASBRO_NAMES),
      ...SHELVES.map((s) => s.title),
      'beyblade stadium launcher starter booster string winder grip takara tomy',
    ]);
  } catch (error) {
    console.error(error);
    return [];
  }
}

const PART_NAMES_QUERY = `#graphql
  query SearchPartNames($handle: String!) {
    product(handle: $handle) {
      options {
        optionValues {
          name
        }
      }
    }
  }
` as const;

async function searchFor(
  {request, context}: Pick<Route.LoaderArgs, 'request' | 'context'>,
  term: string,
): Promise<RegularSearchReturn> {
  const {storefront} = context;
  const variables = getPaginationVariables(request, {pageBy: 8});

  // Search articles, pages, and products for the `q` term
  const {
    errors,
    ...rawItems
  }: {errors?: Array<{message: string}>} & RegularSearchQuery =
    await storefront.query(SEARCH_QUERY, {
      // Products: Spin's scope is part of the query (not filtered afterwards),
      // so paging and counts are Spin-only. Single parts are a separate,
      // capped list shown under the complete products (2026-12-23).
      variables: {...variables, term, ...searchProductQueries(term), partsLimit: PART_SEARCH_LIMIT},
    });

  // Shared Shopify store: drop sister-store products (Card / Character),
  // and their pages / blog articles.
  const items = rawItems?.products
    ? {
        ...rawItems,
        products: {
          ...rawItems.products,
          nodes: rawItems.products.nodes.filter(isOwnProduct),
        },
        parts: {
          ...rawItems.parts,
          nodes: rawItems.parts.nodes.filter(isOwnProduct),
        },
        pages: {
          ...rawItems.pages,
          nodes: rawItems.pages.nodes.filter((p) => isOwnPage(p.handle)),
        },
        articles: {
          ...rawItems.articles,
          nodes: rawItems.articles.nodes.filter((a) => isOwnBlog(a.blog.handle)),
        },
      }
    : rawItems;

  if (!items) {
    throw new Error('No search data returned from Shopify API');
  }

  const total = Object.values(items).reduce(
    (acc: number, {nodes}: {nodes: Array<unknown>}) => acc + nodes.length,
    0,
  );

  const error = errors
    ? errors.map(({message}: {message: string}) => message).join(', ')
    : undefined;

  return {type: 'regular', term, error, result: {total, items}};
}

/**
 * Predictive search query and fragments
 * (adjust as needed)
 */
const PREDICTIVE_SEARCH_ARTICLE_FRAGMENT = `#graphql
  fragment PredictiveArticle on Article {
    __typename
    id
    title
    handle
    blog {
      handle
    }
    image {
      url
      altText
      width
      height
    }
    trackingParameters
  }
` as const;

const PREDICTIVE_SEARCH_COLLECTION_FRAGMENT = `#graphql
  fragment PredictiveCollection on Collection {
    __typename
    id
    title
    handle
    image {
      url
      altText
      width
      height
    }
    trackingParameters
  }
` as const;

const PREDICTIVE_SEARCH_PAGE_FRAGMENT = `#graphql
  fragment PredictivePage on Page {
    __typename
    id
    title
    handle
    trackingParameters
  }
` as const;

const PREDICTIVE_SEARCH_PRODUCT_FRAGMENT = `#graphql
  fragment PredictiveProduct on Product {
    __typename
    id
    tags
    title
    handle
    trackingParameters
    priceRange {
      minVariantPrice {
        amount
        currencyCode
      }
      maxVariantPrice {
        amount
        currencyCode
      }
    }
    selectedOrFirstAvailableVariant(
      selectedOptions: []
      ignoreUnknownOptions: true
      caseInsensitiveMatch: true
    ) {
      id
      image {
        url
        altText
        width
        height
      }
      price {
        amount
        currencyCode
      }
    }
  }
` as const;

const PREDICTIVE_SEARCH_QUERY_FRAGMENT = `#graphql
  fragment PredictiveQuery on SearchQuerySuggestion {
    __typename
    text
    styledText
    trackingParameters
  }
` as const;

// NOTE: https://shopify.dev/docs/api/storefront/latest/queries/predictiveSearch
const PREDICTIVE_SEARCH_QUERY = `#graphql
  query PredictiveSearch(
    $country: CountryCode
    $language: LanguageCode
    $limit: Int!
    $limitScope: PredictiveSearchLimitScope!
    $term: String!
    $productQuery: String!
    $types: [PredictiveSearchType!]
  ) @inContext(country: $country, language: $language) {
    predictiveSearch(
      limit: $limit,
      limitScope: $limitScope,
      query: $term,
      types: $types,
    ) {
      articles {
        ...PredictiveArticle
      }
      collections {
        ...PredictiveCollection
      }
      pages {
        ...PredictivePage
      }
      products {
        ...PredictiveProduct
      }
      queries {
        ...PredictiveQuery
      }
    }
    scopedProducts: products(first: $limit, query: $productQuery, sortKey: RELEVANCE) {
      nodes {
        ...PredictiveProduct
      }
    }
  }
  ${PREDICTIVE_SEARCH_ARTICLE_FRAGMENT}
  ${PREDICTIVE_SEARCH_COLLECTION_FRAGMENT}
  ${PREDICTIVE_SEARCH_PAGE_FRAGMENT}
  ${PREDICTIVE_SEARCH_PRODUCT_FRAGMENT}
  ${PREDICTIVE_SEARCH_QUERY_FRAGMENT}
` as const;

/**
 * Predictive search fetcher
 */
async function predictiveSearch({
  request,
  context,
}: Pick<
  Route.ActionArgs,
  'request' | 'context'
>): Promise<PredictiveSearchReturn> {
  const {storefront} = context;
  const url = new URL(request.url);
  const asked = String(url.searchParams.get('q') || '').trim();
  const term = hasbroSearch(asked)?.term ?? asked;
  const limit = Number(url.searchParams.get('limit') || 10);
  const type = 'predictive';

  if (!term) return {type, term, result: getEmptyPredictiveSearchResult()};

  // Predictively search articles, collections, pages, products, and queries (suggestions)
  const {
    predictiveSearch: rawPredictive,
    scopedProducts,
    errors,
  }: PredictiveSearchQuery & {errors?: Array<{message: string}>} =
    await storefront.query(PREDICTIVE_SEARCH_QUERY, {
      variables: {
        // customize search options as needed
        limit,
        limitScope: 'EACH',
        term,
        productQuery: scopedSearchQuery(term, true),
      },
    });

  if (errors) {
    throw new Error(
      `Shopify API errors: ${errors.map(({message}: {message: string}) => message).join(', ')}`,
    );
  }

  // Shared Shopify store: drop sister-store products; query suggestions
  // are built from the whole store, so they are not shown.
  const items = rawPredictive
    ? {
        ...rawPredictive,
        // Products come from the Spin-scoped products() query above.
        products: scopedProducts.nodes.filter(isOwnProduct),
        collections: rawPredictive.collections.filter((c) =>
          SHELVES.some((s) => s.handle === c.handle),
        ),
        pages: rawPredictive.pages.filter((p) => isOwnPage(p.handle)),
        articles: rawPredictive.articles.filter((a) => isOwnBlog(a.blog.handle)),
        queries: [],
      }
    : rawPredictive;

  if (!items) {
    throw new Error('No predictive search data returned from Shopify API');
  }

  const total = Object.values(items).reduce(
    (acc: number, item: Array<unknown>) => acc + item.length,
    0,
  );

  return {type, term, result: {items, total}};
}
