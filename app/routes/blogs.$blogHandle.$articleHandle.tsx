import {useLoaderData} from 'react-router';
import type {Route} from './+types/blogs.$blogHandle.$articleHandle';
import {Image} from '@shopify/hydrogen';
import {Breadcrumbs} from '~/components/Breadcrumbs';
import {SITE_URL} from '~/lib/constants';
import {redirectIfHandleIsLocalized} from '~/lib/redirect';
import {SITE, blogLabel, isOwnBlog, isOwnProduct, normalizeHandle} from '~/lib/site';
import {MONEY_FRAGMENT, PRODUCT_ITEM_FRAGMENT} from '~/lib/fragments';
import {articleJsonLd} from '~/lib/article-ld';
import {
  ARTICLE_GUIDES,
  articleHref,
  articleProductsQuery,
} from '~/lib/article-guides';
import {
  ArticleCta,
  ArticleProducts,
  RelatedArticles,
} from '~/components/article/ArticleExtras';

/** Same default share image as the home page (articles have no image). */
const DEFAULT_OG_IMAGE = `${SITE_URL}/images/og-home.png`;

export const meta: Route.MetaFunction = ({data}) => {
  const article = data?.article;
  if (!article) return [{title: `Not found | ${SITE.name}`}];
  const title = `${article.seo?.title?.trim() || article.title} | ${SITE.name}`;
  const description = article.seo?.description?.trim() || '';
  const url = `${SITE_URL}/blogs/${encodeURIComponent(data.blogHandle)}/${encodeURIComponent(article.handle)}`;
  const image = article.image?.url ?? DEFAULT_OG_IMAGE;
  return [
    {title},
    ...(description ? [{name: 'description', content: description}] : []),
    {property: 'og:title', content: title},
    ...(description
      ? [{property: 'og:description', content: description}]
      : []),
    {property: 'og:type', content: 'article'},
    {property: 'og:url', content: url},
    {property: 'og:image', content: image},
    {property: 'og:site_name', content: SITE.name},
    {property: 'article:published_time', content: article.publishedAt},
    {name: 'twitter:card', content: 'summary_large_image'},
    {name: 'twitter:title', content: title},
    {name: 'twitter:image', content: image},
    ...articleJsonLd({
      url,
      headline: article.title,
      description,
      publishedAt: article.publishedAt,
      image,
      siteName: SITE.name,
      siteUrl: SITE_URL,
      blogTitle: data.blogTitle,
      blogUrl: `${SITE_URL}/blogs/${encodeURIComponent(data.blogHandle)}`,
    }),
  ];
};

export async function loader(args: Route.LoaderArgs) {
  return loadCriticalData(args);
}

async function loadCriticalData({context, request, params}: Route.LoaderArgs) {
  const blogHandle = normalizeHandle(params.blogHandle);
  const articleHandle = normalizeHandle(params.articleHandle);

  // Shared store: only Spin's own blogs (allowlist in site.ts).
  if (!articleHandle || !blogHandle || !isOwnBlog(blogHandle)) {
    throw new Response('Not found', {status: 404});
  }

  const {blog} = await context.storefront.query(ARTICLE_QUERY, {
    variables: {blogHandle, articleHandle},
    cache: context.storefront.CacheLong(),
  });

  if (!blog?.articleByHandle) {
    throw new Response('Not found', {status: 404});
  }

  // Handles are compared decoded + NFC, so a Japanese handle in the URL
  // (percent-encoded) never triggers a redirect to itself.
  redirectIfHandleIsLocalized(
    request,
    {handle: articleHandle, data: blog.articleByHandle},
    {handle: blogHandle, data: {handle: normalizeHandle(blog.handle)}},
  );

  // Products, shelf links and related guides (2026-12-25 SEO plan A–D).
  const guide = ARTICLE_GUIDES[articleHandle];
  const [products, related] = await Promise.all([
    guide ? loadGuideProducts(context, articleProductsQuery(guide)) : [],
    guide
      ? loadRelated(context, blogHandle, guide.related)
      : Promise.resolve([] as Array<{href: string; title: string}>),
  ]);

  return {
    article: blog.articleByHandle,
    blogHandle,
    blogTitle: blogLabel(blogHandle, blog.title),
    guide: guide ? {cta: guide.cta, productsHeading: guide.productsHeading} : null,
    products,
    related,
  };
}

/** Own products only (SCOPE_QUERY in the query + isOwnProduct), best sellers first. */
async function loadGuideProducts(
  context: Route.LoaderArgs['context'],
  query: string,
) {
  try {
    const {products} = await context.storefront.query(ARTICLE_PRODUCTS_QUERY, {
      variables: {query, first: 24},
      cache: context.storefront.CacheShort(),
    });
    return products.nodes.filter(isOwnProduct).slice(0, 4);
  } catch {
    return []; // the article still renders without the block
  }
}

/** Related guides that exist and are published (titles from Shopify). */
async function loadRelated(
  context: Route.LoaderArgs['context'],
  blogHandle: string,
  handles: readonly string[],
) {
  try {
    const {blog} = await context.storefront.query(RELATED_ARTICLES_QUERY, {
      variables: {blogHandle},
      cache: context.storefront.CacheLong(),
    });
    const byHandle = new Map(
      (blog?.articles.nodes ?? []).map((a) => [normalizeHandle(a.handle), a.title]),
    );
    return handles
      .filter((h) => byHandle.has(h))
      .map((h) => ({href: articleHref(h), title: byHandle.get(h) as string}));
  } catch {
    return [];
  }
}

/**
 * Article body from Shopify (h2–h4, p, ul/ol, table, a). Descendant
 * selectors because the body is raw HTML; tables scroll sideways on narrow
 * screens instead of widening the page.
 */
const ARTICLE_BODY =
  'mt-8 text-[15px] leading-relaxed text-chrome-300 ' +
  '[&_h2]:mb-3 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-chrome-200 ' +
  '[&_h3]:mb-3 [&_h3]:mt-8 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-chrome-200 ' +
  '[&_h4]:mb-2 [&_h4]:mt-6 [&_h4]:text-base [&_h4]:font-semibold [&_h4]:text-chrome-200 ' +
  '[&_p]:mb-4 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-1 ' +
  '[&_strong]:font-semibold [&_strong]:text-chrome-200 [&_a]:text-holo-500 [&_a]:underline ' +
  '[&_table]:mb-6 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_table]:border-collapse [&_table]:text-sm ' +
  '[&_th]:border [&_th]:border-vault-700 [&_th]:bg-white [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_th]:text-chrome-200 ' +
  '[&_td]:border [&_td]:border-vault-700 [&_td]:bg-white [&_td]:px-3 [&_td]:py-2 [&_td]:align-top ' +
  '[&_img]:my-6 [&_img]:rounded-[4px]';

export default function Article() {
  const {article, blogHandle, blogTitle, guide, products, related} =
    useLoaderData<typeof loader>();
  const {title, image, contentHtml} = article;

  const publishedDate = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(article.publishedAt));

  return (
    <article className="mx-auto max-w-[820px] px-4 pb-14 pt-[18px] md:px-10">
      <Breadcrumbs
        className="mb-5"
        truncateLast
        items={[
          {label: 'Home', href: '/'},
          {label: blogTitle, href: `/blogs/${encodeURIComponent(blogHandle)}`},
          {label: title},
        ]}
      />
      <h1 className="m-0 text-[24px] font-bold leading-tight text-chrome-200 md:text-[30px]">
        {title}
      </h1>
      <p className="mb-0 mt-3 text-[13px] text-chrome-400">
        <time dateTime={article.publishedAt}>{publishedDate}</time>
      </p>
      {image && (
        <div className="mt-6 overflow-hidden rounded-[4px]">
          <Image data={image} sizes="90vw" loading="eager" className="w-full" />
        </div>
      )}
      <div
        className={ARTICLE_BODY}
        dangerouslySetInnerHTML={{__html: contentHtml}}
      />
      {guide && (
        <>
          <ArticleProducts
            products={products}
            heading={guide.productsHeading}
            article={article.handle}
          />
          <ArticleCta links={guide.cta} article={article.handle} />
        </>
      )}
      <RelatedArticles items={related} article={article.handle} />
    </article>
  );
}

// NOTE: https://shopify.dev/docs/api/storefront/latest/objects/blog#field-blog-articlebyhandle
const ARTICLE_QUERY = `#graphql
  query Article(
    $articleHandle: String!
    $blogHandle: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(language: $language, country: $country) {
    blog(handle: $blogHandle) {
      handle
      title
      articleByHandle(handle: $articleHandle) {
        handle
        title
        contentHtml
        publishedAt
        image {
          id
          altText
          url
          width
          height
        }
        seo {
          description
          title
        }
      }
    }
  }
` as const;

const ARTICLE_PRODUCTS_QUERY = `#graphql
  ${MONEY_FRAGMENT}
  ${PRODUCT_ITEM_FRAGMENT}
  query ArticleProducts(
    $query: String!
    $first: Int!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    products(first: $first, query: $query, sortKey: BEST_SELLING) {
      nodes {
        ...ProductItem
      }
    }
  }
` as const;

const RELATED_ARTICLES_QUERY = `#graphql
  query RelatedArticles(
    $blogHandle: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    blog(handle: $blogHandle) {
      articles(first: 50) {
        nodes {
          handle
          title
        }
      }
    }
  }
` as const;
