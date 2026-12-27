import {useEffect, useMemo, useRef, useState} from 'react';
import {Link, redirect, useFetcher, useLoaderData} from 'react-router';
import type {Route} from './+types/blogs.$blogHandle.$articleHandle';
import {Image} from '@shopify/hydrogen';
import {SITE_URL} from '~/lib/constants';
import {redirectIfHandleIsLocalized} from '~/lib/redirect';
import {
  SITE,
  blogHandleFromPath,
  blogLabel,
  blogMovedTo,
  blogPath,
  isOwnBlog,
  isOwnProduct,
  normalizeHandle,
} from '~/lib/site';
import {MONEY_FRAGMENT, PRODUCT_ITEM_FRAGMENT} from '~/lib/fragments';
import {modelPieces, splitArticle, type TocItem} from '~/lib/article-body';
import {
  articleJsonLd,
  articleShareImage,
  firstBodyImage,
  shareImageMeta,
} from '~/lib/article-ld';
import {withLivePrices} from '~/lib/article-live';
import {withTopProducts} from '~/lib/article-shop';
import {useAside} from '~/components/Aside';
import {
  ARTICLE_GUIDES,
  ARTICLE_UPDATED,
  articleHref,
  articleProductsQuery,
  keepForGuide,
} from '~/lib/article-guides';
import {
  ArticleCta,
  ArticleProducts,
  RelatedArticles,
} from '~/components/article/ArticleExtras';
import articleStyles from '~/styles/article.css?url';

/** Same default share image as the home page, for articles with no picture. */
const DEFAULT_OG_IMAGE = `${SITE_URL}/images/og-home.png`;

/** The contents list only pays off with a few sections. */
const MIN_TOC_ITEMS = 3;

export const links: Route.LinksFunction = () => [
  {rel: 'stylesheet', href: articleStyles},
];

export const meta: Route.MetaFunction = ({data}) => {
  const article = data?.article;
  if (!article) return [{title: `Not found | ${SITE.name}`}];
  const title = `${article.seo?.title?.trim() || article.title} | ${SITE.name}`;
  const description = article.seo?.description?.trim() || '';
  const url = `${SITE_URL}/blogs/${blogPath(data.blogHandle)}/${encodeURIComponent(article.handle)}`;
  const image = data.shareImage;
  return [
    {title},
    ...(description ? [{name: 'description', content: description}] : []),
    {property: 'og:title', content: title},
    ...(description
      ? [{property: 'og:description', content: description}]
      : []),
    {property: 'og:type', content: 'article'},
    {property: 'og:url', content: url},
    {property: 'og:site_name', content: SITE.name},
    {property: 'article:published_time', content: article.publishedAt},
    ...(data.updatedAt
      ? [{property: 'article:modified_time', content: data.updatedAt}]
      : []),
    {name: 'twitter:title', content: title},
    ...(image
      ? shareImageMeta(image)
      : [
          {property: 'og:image', content: DEFAULT_OG_IMAGE},
          {name: 'twitter:card', content: 'summary_large_image'},
          {name: 'twitter:image', content: DEFAULT_OG_IMAGE},
        ]),
    ...articleJsonLd({
      url,
      headline: article.title,
      description,
      publishedAt: article.publishedAt,
      updatedAt: data.updatedAt,
      image: data.ldImage,
      siteName: SITE.name,
      siteUrl: SITE_URL,
      blogTitle: data.blogTitle,
      blogUrl: `${SITE_URL}/blogs/${blogPath(data.blogHandle)}`,
    }),
  ];
};

export async function loader(args: Route.LoaderArgs) {
  return loadCriticalData(args);
}

async function loadCriticalData({context, request, params}: Route.LoaderArgs) {
  // Old Japanese blog URL → English one (301), see BLOG_PATHS in site.ts.
  const moved = blogMovedTo(request);
  if (moved) throw redirect(moved, 301);
  const blogHandle = blogHandleFromPath(params.blogHandle);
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

  // The body is split on the server (hero picture, lead, contents list), so
  // the raw HTML is not sent twice in the page data.
  const {contentHtml, ...article} = blog.articleByHandle;

  // Products, shelf links and related guides (2026-12-25 SEO plan A–D).
  const guide = ARTICLE_GUIDES[articleHandle];
  const [html, products, related] = await Promise.all([
    withLivePrices(contentHtml, context.storefront),
    guide
      ? loadGuideProducts(context, articleProductsQuery(guide), (p) =>
          keepForGuide(guide, p),
        )
      : [],
    guide
      ? loadRelated(context, blogHandle, guide.related)
      : Promise.resolve([] as Array<{href: string; title: string}>),
  ]);

  return {
    article,
    updatedAt: ARTICLE_UPDATED[articleHandle] ?? null,
    // The large share picture; a small part photo is not one (12-26 SEO audit).
    ldImage:
      articleShareImage(article.image?.url, contentHtml) ??
      article.image?.url ??
      firstBodyImage(contentHtml) ??
      null,
    shareImage: articleShareImage(article.image?.url, contentHtml),
    parts: splitArticle(
      guide?.shopAtTop
        ? withTopProducts(html, guide.productsHeading, products)
        : html,
    ),
    blogHandle,
    blogTitle: blogLabel(blogHandle, blog.title),
    guide: guide
      ? {cta: guide.cta, productsHeading: guide.productsHeading}
      : null,
    products,
    related,
  };
}

/** Own products only (SCOPE_QUERY in the query + isOwnProduct), best sellers first. */
async function loadGuideProducts(
  context: Route.LoaderArgs['context'],
  query: string,
  keep: (p: {title: string; tags?: readonly string[] | null}) => boolean,
) {
  try {
    const {products} = await context.storefront.query(ARTICLE_PRODUCTS_QUERY, {
      variables: {query, first: 24},
      cache: context.storefront.CacheShort(),
    });
    return products.nodes.filter((p) => isOwnProduct(p) && keep(p)).slice(0, 4);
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

const DATE = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

export default function Article() {
  const data = useLoaderData<typeof loader>();
  // A new article (client navigation) starts with fresh contents state.
  return <GuideArticle key={data.article.handle} {...data} />;
}

type LoaderData = ReturnType<typeof useLoaderData<typeof loader>>;

const NO_TOC: TocItem[] = [];

function GuideArticle({
  article,
  parts,
  updatedAt,
  blogHandle,
  blogTitle,
  guide,
  products,
  related,
}: LoaderData) {
  const {title, image} = article;
  const {mediaHtml, leadHtml, bodyHtml, toc, minutes} = parts;
  const showToc = toc.length >= MIN_TOC_ITEMS;
  const hasMedia = Boolean(mediaHtml || image);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(toc[0]?.id);
  // React 19 writes innerHTML again whenever the {__html} object is new, even
  // with the same text: that restarts the hero video and drops the motion
  // state (and observed headings) on every re-render, e.g. when the contents
  // mark moves. Keep the objects stable.
  const leadHtmlProp = useMemo(() => ({__html: leadHtml ?? ''}), [leadHtml]);
  const mediaHtmlProp = useMemo(() => ({__html: mediaHtml ?? ''}), [mediaHtml]);
  const bodyHtmlProp = useMemo(() => ({__html: bodyHtml}), [bodyHtml]);

  // "Add these 3 parts": the form is part of the article's HTML. Sent in the
  // background, then the cart opens.
  const adder = useFetcher();
  const {open} = useAside();
  const onSubmit = (e: React.FormEvent<HTMLDivElement>) => {
    const form = e.target as HTMLFormElement;
    if (!form.matches('form[data-add-combo]')) return;
    e.preventDefault();
    const data = new FormData(form);
    data.delete('redirectTo'); // stay on the article
    void adder.submit(data, {method: 'post', action: '/cart'});
    open('cart');
  };

  useGuideMotion(bodyRef, showToc ? toc : NO_TOC, setCurrent);

  return (
    <article className="gd">
      <header className="gd-hero">
        <div
          className={hasMedia ? 'gd-hero__in' : 'gd-hero__in gd-hero__in--solo'}
        >
          <nav className="gd-crumb" aria-label="Breadcrumb">
            <Link to="/" prefetch="intent">
              Home
            </Link>
            {' / '}
            <Link
              to={`/blogs/${blogPath(blogHandle)}`}
              prefetch="intent"
            >
              {blogTitle}
            </Link>
          </nav>
          <div>
            <h1>
              {modelPieces(title).map((p) =>
                p.model ? (
                  <span key={p.text} className="gd-nb">
                    {p.text}
                  </span>
                ) : (
                  p.text
                ),
              )}
            </h1>
            {leadHtml ? (
              <p
                className="gd-hero__lead"
                dangerouslySetInnerHTML={leadHtmlProp}
              />
            ) : null}
            <p className="gd-meta">
              <span>
                {updatedAt ? 'Updated' : 'Published'}{' '}
                <time dateTime={updatedAt ?? article.publishedAt}>
                  {DATE.format(new Date(updatedAt ?? article.publishedAt))}
                </time>
              </span>
              <span>{minutes} min read</span>
              <span>{SITE.name}, Yokohama</span>
            </p>
          </div>
          {mediaHtml ? (
            <div
              className="gd-hero__media"
              dangerouslySetInnerHTML={mediaHtmlProp}
            />
          ) : image ? (
            <div className="gd-hero__media">
              <Image
                data={image}
                sizes="(min-width: 768px) 520px, 100vw"
                loading="eager"
              />
            </div>
          ) : null}
        </div>
      </header>
      <div className={showToc ? 'gd-frame' : 'gd-frame gd-frame--solo'}>
        {showToc ? <Contents toc={toc} current={current} /> : null}
        <div
          ref={bodyRef}
          className="gd-body"
          onSubmit={onSubmit}
          dangerouslySetInnerHTML={bodyHtmlProp}
        />
      </div>
      {guide || related.length ? (
        <div className="gd-after">
          {guide ? (
            <>
              <ArticleProducts
                products={products}
                heading={guide.productsHeading}
                article={article.handle}
              />
              <ArticleCta links={guide.cta} article={article.handle} />
            </>
          ) : null}
          <RelatedArticles items={related} article={article.handle} />
        </div>
      ) : null}
    </article>
  );
}

function Contents({toc, current}: {toc: TocItem[]; current?: string}) {
  const listRef = useRef<HTMLOListElement>(null);

  // Narrow screens: the contents bar scrolls sideways; keep the marked
  // section inside it.
  useEffect(() => {
    const list = listRef.current;
    if (!list || list.scrollWidth <= list.clientWidth) return;
    const link = list.querySelector<HTMLElement>('a[aria-current]');
    if (!link) return;
    const l = link.getBoundingClientRect();
    const o = list.getBoundingClientRect();
    if (l.left >= o.left + 16 && l.right <= o.right - 16) return;
    list.scrollBy({
      left: l.left - o.left - 16,
      behavior: calm() ? 'auto' : 'smooth',
    });
  }, [current]);

  return (
    <nav className="gd-toc" aria-label="On this page">
      <p>On this page</p>
      <ol ref={listRef}>
        {toc.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              aria-current={item.id === current ? 'location' : undefined}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function calm() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The page's only script work (same as the design mock): mark the section in
 * view, and let each build sheet's parts come together once when it scrolls
 * in. `.is-wait` is added here, so without script everything is visible.
 * People who ask for less motion get no animation and paused videos with
 * controls.
 */
function useGuideMotion(
  bodyRef: React.RefObject<HTMLDivElement | null>,
  toc: TocItem[],
  setCurrent: (id: string) => void,
) {
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const cleanups: Array<() => void> = [];

    if (toc.length) {
      const heads = toc
        .map(({id}) => document.getElementById(id))
        .filter((h): h is HTMLElement => !!h && body.contains(h));
      // The watched area is everything above the line at 25% of the screen
      // (the mock's band, opened upward), so a heading that crosses the line
      // in either direction is reported, even after a jump past several.
      // Then mark the last heading above the line.
      // On short screens a heading reached from the contents list stops
      // below 25% (at its scroll-margin): count that position as "here" too.
      // The observer's line and the marking line must be the same line, or a
      // heading can settle between them without being reported. Both depend
      // on the screen height, so they are set again when it changes
      // (rotating a phone, resizing a window).
      let line = 0;
      let sections: IntersectionObserver | null = null;
      const pick = () => {
        let id = toc[0].id;
        for (const h of heads) {
          if (h.getBoundingClientRect().top > line) break;
          id = h.id;
        }
        setCurrent(id);
      };
      const watch = () => {
        const stop =
          parseFloat(getComputedStyle(heads[0] ?? body).scrollMarginTop) || 0;
        const next = Math.round(Math.max(window.innerHeight * 0.25, stop + 8));
        if (sections && next === line) return;
        line = next;
        sections?.disconnect();
        const io = new IntersectionObserver(pick, {
          rootMargin: `100000px 0px ${line - window.innerHeight}px 0px`,
        });
        heads.forEach((h) => io.observe(h));
        sections = io;
      };
      watch();
      window.addEventListener('resize', watch);
      cleanups.push(() => {
        window.removeEventListener('resize', watch);
        sections?.disconnect();
      });
      // A contents link or a #link: mark that section straight away.
      const onHash = () => {
        let id = window.location.hash.slice(1);
        try {
          id = decodeURIComponent(id);
        } catch {
          return; // a broken #% link: ignore it, never break the page
        }
        if (toc.some((t) => t.id === id)) setCurrent(id);
      };
      onHash();
      window.addEventListener('hashchange', onHash);
      cleanups.push(() => window.removeEventListener('hashchange', onHash));
    }

    const waiting: Element[] = [];
    if (calm()) {
      body
        .closest('.gd')
        ?.querySelectorAll('video')
        .forEach((v) => {
          v.autoplay = false;
          v.removeAttribute('autoplay');
          v.controls = true;
          if (!v.paused || v.currentTime > 0) {
            v.pause();
            v.load(); // back to the first frame (poster)
          }
        });
    } else {
      const kits = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            e.target.classList.remove('is-wait');
            kits.unobserve(e.target);
          }
        },
        {threshold: 0.35},
      );
      body.querySelectorAll('.bx-kit').forEach((kit) => {
        // Already on screen (or passed): leave it as it is, no flash.
        if (kit.getBoundingClientRect().top < window.innerHeight) return;
        kit.classList.add('is-wait');
        waiting.push(kit);
        kits.observe(kit);
      });
      cleanups.push(() => kits.disconnect());
    }

    return () => {
      cleanups.forEach((undo) => undo());
      waiting.forEach((k) => k.classList.remove('is-wait'));
    };
  }, [bodyRef, toc, setCurrent]);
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
