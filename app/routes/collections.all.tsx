import type {Route} from './+types/collections.all';
import {useLoaderData} from 'react-router';
import {getPaginationVariables} from '@shopify/hydrogen';
import {PaginatedResourceSection} from '~/components/PaginatedResourceSection';
import {ProductCard} from '~/components/ProductCard';
import {MONEY_FRAGMENT, PRODUCT_ITEM_FRAGMENT} from '~/lib/fragments';
import type {ProductItemFragment} from 'storefrontapi.generated';
import {SCOPE_QUERY, SITE, isOwnProduct} from '~/lib/site';

// 2026-12-01 (#1620): 説明が空だった。トップと同じ事実だけ (値段・送料無料・関税・真贋の語は書かない、RULES.md §3)
const ALL_DESCRIPTION =
  'Every product at Tokyo Spin Vault: Japanese Takara Tomy Beyblade X starters, boosters, stadiums and event-limited releases, shipped from Japan with tracking.';

export const meta: Route.MetaFunction = () => {
  const title = `All products | ${SITE.name}`;
  return [
    {title},
    {name: 'description', content: ALL_DESCRIPTION},
    {property: 'og:title', content: title},
    {property: 'og:description', content: ALL_DESCRIPTION},
  ];
};

export async function loader(args: Route.LoaderArgs) {
  const criticalData = await loadCriticalData(args);
  return criticalData;
}

async function loadCriticalData({context, request}: Route.LoaderArgs) {
  const {storefront} = context;
  const paginationVariables = getPaginationVariables(request, {pageBy: 12});

  const [{products}] = await Promise.all([
    storefront.query(CATALOG_QUERY, {
      variables: {...paginationVariables, query: SCOPE_QUERY},
      cache: storefront.CacheShort(),
    }),
  ]);
  // Shared Shopify store: only Spin-tagged products are queried
  // and again here.
  return {
    products: {...products, nodes: products.nodes.filter(isOwnProduct)},
  };
}

export default function Collection() {
  const {products} = useLoaderData<typeof loader>();

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 md:py-16">
      <h1 className="font-heading text-2xl md:text-3xl text-silver-metallic mb-3">
        All Products
      </h1>
      <p className="text-chrome-500 text-sm mb-12">
        The complete vault inventory
      </p>
      <PaginatedResourceSection<ProductItemFragment>
        connection={products}
        resourcesClassName="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6"
      >
        {({node: product, index}) => (
          <ProductCard
            key={product.id}
            product={product}
            loading={index < 8 ? 'eager' : 'lazy'}
          />
        )}
      </PaginatedResourceSection>
    </div>
  );
}

const CATALOG_QUERY = `#graphql
  ${MONEY_FRAGMENT}
  ${PRODUCT_ITEM_FRAGMENT}
  query Catalog(
    $query: String
    $country: CountryCode
    $language: LanguageCode
    $first: Int
    $last: Int
    $startCursor: String
    $endCursor: String
  ) @inContext(country: $country, language: $language) {
    products(first: $first, last: $last, before: $startCursor, after: $endCursor, query: $query) {
      nodes {
        ...ProductItem
      }
      pageInfo {
        hasPreviousPage
        hasNextPage
        startCursor
        endCursor
      }
    }
  }
` as const;
