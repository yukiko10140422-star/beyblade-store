import {useLoaderData} from 'react-router';
import type {Route} from './+types/_index';
import {
  CategoryTiles,
  EbayRecord,
  FactsBand,
  HomeHero,
  ProductGridSection,
} from '~/components/home/HomeSections';
import {HomeEbayReviews} from '~/components/EbayReviews';
import {latestReviews, reviewTotal} from '~/lib/ebay-reviews.server';
import {PartsBuilderPromo} from '~/components/PartsBuilderPromo';
import {CampaignHome} from '~/components/Campaign';
import {CAMPAIGN, campaignMsLeft} from '~/lib/campaign';
import {loadPartsShowcase} from '~/lib/parts-builder';
import {SITE_URL} from '~/lib/constants';
import {MONEY_FRAGMENT, PRODUCT_ITEM_FRAGMENT} from '~/lib/fragments';
import {
  FEATURED_COLLECTION,
  SCOPE_QUERY,
  SITE,
  isOwnProduct,
} from '~/lib/site';
import {organizationJsonLd} from '~/lib/structured-data';

export const meta: Route.MetaFunction = () => {
  const title = `${SITE.name} | Japanese Beyblade X shipped from Japan`;
  const description =
    'Japanese Takara Tomy Beyblade X: starters, boosters, stadiums and event-limited releases, shipped from Japan with tracking.';
  return [
    {title},
    {name: 'description', content: description},
    {property: 'og:title', content: title},
    {property: 'og:description', content: description},
    {property: 'og:type', content: 'website'},
    {property: 'og:url', content: SITE_URL},
    {property: 'og:image', content: `${SITE_URL}/images/og-home.png`},
    {property: 'og:image:width', content: '1200'},
    {property: 'og:image:height', content: '630'},
    {property: 'og:site_name', content: SITE.name},
    {name: 'twitter:card', content: 'summary_large_image'},
    {name: 'twitter:title', content: title},
    {name: 'twitter:description', content: description},
    {name: 'twitter:image', content: `${SITE_URL}/images/og-home.png`},
    {
      'script:ld+json': organizationJsonLd(
        SITE_URL,
        `${SITE_URL}/images/logo.png`,
      ),
    },
    {
      'script:ld+json': {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: SITE.name,
        url: SITE_URL,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${SITE_URL}/search?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    },
  ];
};

export async function loader({context, request}: Route.LoaderArgs) {
  const {storefront} = context;
  // Shared Shopify store: only Spin-tagged products are queried
  // and again after it.
  const bestSellers = storefront
    .query(BEST_SELLERS_QUERY, {
      variables: {query: SCOPE_QUERY},
      cache: storefront.CacheShort(),
    })
    .then((res) => res.products.nodes.filter(isOwnProduct).slice(0, 8))
    .catch((error: Error) => {
      console.error(error);
      return null;
    });
  // Featured (owner-picked): the manual collection FEATURED_COLLECTION, in the
  // order the owner set in Shopify admin. Own-store products only; nothing is
  // shown when the collection is missing or empty.
  const featured = storefront
    .query(HOME_FEATURED_QUERY, {
      variables: {handle: FEATURED_COLLECTION},
      cache: storefront.CacheShort(),
    })
    .then(
      (res) =>
        res.collection?.products.nodes.filter((p) => isOwnProduct(p)).slice(0, 8) ??
        null,
    )
    .catch((error: Error) => {
      console.error(error);
      return null;
    });

  // The parts builder is the store's feature (owner 2026-12-09): top of home.
  const partsShowcase = loadPartsShowcase(storefront);

  // Campaign row: awaited, so it is in the first HTML (no layout shift).
  const onSale =
    campaignMsLeft(request) > 0 ? await loadOnSale(storefront) : null;

  return {
    featured,
    bestSellers,
    partsShowcase,
    onSale,
    ebayReviews: latestReviews(4),
    ebayReviewTotal: reviewTotal(),
  };
}

/** Four sale products in stock: the owner's picks first, then the shelf's order. */
async function loadOnSale(
  storefront: Route.LoaderArgs['context']['storefront'],
) {
  try {
    const {collection} = await storefront.query(HOME_ON_SALE_QUERY, {
      variables: {handle: CAMPAIGN.saleShelf},
      cache: storefront.CacheShort(),
    });
    const pinned: readonly string[] = CAMPAIGN.pinned;
    const rank = (handle: string) => {
      const i = pinned.indexOf(handle);
      return i < 0 ? pinned.length : i;
    };
    return (collection?.products.nodes ?? [])
      .filter((p) => p.availableForSale && isOwnProduct(p))
      .sort((a, b) => rank(a.handle) - rank(b.handle))
      .slice(0, 4);
  } catch (error) {
    console.error(error);
    return null; // the page still renders without the row
  }
}

export default function Homepage() {
  const data = useLoaderData<typeof loader>();
  return (
    <div>
      <CampaignHome products={data.onSale} />
      <PartsBuilderPromo showcase={data.partsShowcase} />
      <HomeHero />
      <ProductGridSection title="Featured" products={data.featured} />
      <ProductGridSection
        title="Best sellers"
        products={data.bestSellers}
        viewAllHref="/collections/all-beyblades"
      />
      <CategoryTiles />
      <HomeEbayReviews
        reviews={data.ebayReviews}
        total={data.ebayReviewTotal}
      />
      <EbayRecord />
      <FactsBand />
    </div>
  );
}

const BEST_SELLERS_QUERY = `#graphql
  ${MONEY_FRAGMENT}
  ${PRODUCT_ITEM_FRAGMENT}
  query BestSellers(
    $query: String
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    products(first: 12, sortKey: BEST_SELLING, query: $query) {
      nodes {
        ...ProductItem
      }
    }
  }
` as const;

const HOME_ON_SALE_QUERY = `#graphql
  ${MONEY_FRAGMENT}
  ${PRODUCT_ITEM_FRAGMENT}
  query HomeOnSale(
    $handle: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    collection(handle: $handle) {
      products(first: 50, sortKey: COLLECTION_DEFAULT) {
        nodes {
          ...ProductItem
          availableForSale
        }
      }
    }
  }
` as const;

const HOME_FEATURED_QUERY = `#graphql
  ${MONEY_FRAGMENT}
  ${PRODUCT_ITEM_FRAGMENT}
  query HomeFeatured(
    $handle: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    collection(handle: $handle) {
      products(first: 12, sortKey: COLLECTION_DEFAULT) {
        nodes {
          ...ProductItem
        }
      }
    }
  }
` as const;
