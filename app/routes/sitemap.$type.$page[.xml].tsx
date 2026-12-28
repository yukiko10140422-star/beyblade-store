import {partsBuilderReady} from '~/lib/parts-builder';
import type {Route} from './+types/sitemap.$type.$page[.xml]';
import {loadShelfDays} from '~/lib/shelf-days';
import {ARTICLE_UPDATED} from '~/lib/article-guides';
import {
  PARTS_BUILDER,
  SPIN_BLOG_HANDLES,
  blogPath,
  SPIN_PAGE_HANDLES,
  SPIN_PAGE_REDIRECTS,
} from '~/lib/site';
import {loadShelfCounts, visibleShelves} from '~/lib/shelf-counts';
import {
  loadSitemapProductHandles,
  sitemapFileSlice,
} from '~/lib/sitemap-products';

/**
 * Scoped sitemaps (same shape as Tokyo Card / Character Vault).
 *
 * Hydrogen's getSitemap() lists every product / collection / page published
 * to this storefront. Since 2026-11-17 the storefront also carries the Card
 * and Character Vault catalog (the three sites run as one Hydrogen app), so:
 * - products: products with Spin's scope tag (SCOPE_QUERY + isOwnProduct)
 * - collections: the shelf allowlist, without shelves that have no Spin
 *   product (those pages are noindex; all shelves stay when the counts
 *   cannot be read)
 * - pages: the site's own info routes + allowlisted Shopify pages that are
 *   not redirected (SPIN_PAGE_REDIRECTS sends 4 of them to the info routes)
 * - blogs: each allowlisted blog and all its articles (read to the last page)
 * Products are split into files of up to SITEMAP_FILE_SIZE URLs
 * (/sitemap/products/1.xml, 2.xml, ... listed by the index; see
 * ~/lib/sitemap-products). The other types have one file (page 1).
 */
const PAGE_SIZE = 250;
const MAX_ARTICLES = 5_000;
const SITEMAP_TYPES = ['products', 'collections', 'pages', 'blogs'] as const;
type SitemapType = (typeof SITEMAP_TYPES)[number];

/** The site's own info pages (app/routes/*.tsx), not Shopify pages. */
const INFO_ROUTES = ['/about', '/reviews', '/shipping', '/returns', '/faq', '/contact'];

type SitemapUrl = {loc: string; lastmod?: string};

export async function loader({request, params, context}: Route.LoaderArgs) {
  const {type, page} = params;
  const pageNumber = /^[1-9][0-9]*$/.test(page ?? '') ? Number(page) : 0;
  if (
    !SITEMAP_TYPES.includes(type as SitemapType) ||
    pageNumber < 1 ||
    (type !== 'products' && pageNumber !== 1)
  ) {
    throw new Response('Not found', {status: 404});
  }

  const origin = new URL(request.url).origin;
  let urls: SitemapUrl[] | null;
  try {
    urls = await sitemapUrls(
      type as SitemapType,
      origin,
      context.storefront,
      pageNumber,
    );
  } catch (error) {
    // 読み切れない時は途中までを 24 時間配らず、キャッシュさせない 503 (監査 M-4、2026-12-01。フィードと同じ方針)
    console.error(error);
    return new Response('Sitemap temporarily unavailable', {
      status: 503,
      headers: {'Cache-Control': 'no-store', 'Retry-After': '120'},
    });
  }

  if (!urls) throw new Response('Not found', {status: 404});

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) =>
      `  <url><loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`,
  )
  .join('\n')}
</urlset>`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': `max-age=${60 * 60 * 24}`,
    },
  });
}

async function sitemapUrls(
  type: SitemapType,
  origin: string,
  storefront: Route.LoaderArgs['context']['storefront'],
  page: number,
): Promise<SitemapUrl[] | null> {
  switch (type) {
    case 'collections': {
      const shelves = visibleShelves(await loadShelfCounts(storefront));
      const days = await loadShelfDays(
        storefront,
        shelves.map((s) => s.handle),
      );
      return shelves.map((s) => ({
        loc: `${origin}/collections/${s.handle}`,
        lastmod: days[s.handle],
      }));
    }
    case 'pages':
      return [
        {loc: `${origin}/`},
        ...INFO_ROUTES.map((r) => ({loc: `${origin}${r}`})),
        // The parts builder, only while its three products are live.
        ...((await partsBuilderReady(storefront))
          ? [{loc: `${origin}${PARTS_BUILDER.path}`}]
          : []),
        ...SPIN_PAGE_HANDLES.filter((h) => !SPIN_PAGE_REDIRECTS[h]).map(
          (h) => ({loc: `${origin}/pages/${encodeURIComponent(h)}`}),
        ),
      ];
    case 'blogs':
      return fetchBlogUrls(storefront, origin);
    case 'products':
      return (
        sitemapFileSlice(
          await loadSitemapProductHandles(storefront),
          page,
        )?.map(({handle, lastmod}) => ({
          loc: `${origin}/products/${encodeURIComponent(handle)}`,
          // Publication or newest photo, not updatedAt (~/lib/content-day).
          lastmod,
        })) ?? null
      );
  }
}

/** Each allowlisted blog, then every article in it (to the last page). */
async function fetchBlogUrls(
  storefront: Route.LoaderArgs['context']['storefront'],
  origin: string,
): Promise<SitemapUrl[]> {
  const out: SitemapUrl[] = [];
  for (const blogHandle of SPIN_BLOG_HANDLES) {
    const base = `${origin}/blogs/${blogPath(blogHandle)}`;
    const articles: SitemapUrl[] = [];
    let after: string | null = null;
    let found = false;
    while (articles.length < MAX_ARTICLES) {
      const res: SitemapArticlesResult = await storefront.query(
        SITEMAP_ARTICLES_QUERY,
        {
          variables: {blogHandle, first: PAGE_SIZE, after},
          cache: storefront.CacheLong(),
        },
      );
      const conn = res.blog?.articles;
      if (!conn) break;
      found = true;
      articles.push(
        ...conn.nodes.map((a) => ({
          loc: `${base}/${encodeURIComponent(a.handle)}`,
          // Only the day the text really changed (ARTICLE_UPDATED). publishedAt does
          // not move on a rewrite, so an article without a line there has no lastmod.
          lastmod: ARTICLE_UPDATED[a.handle],
        })),
      );
      if (!conn.pageInfo.hasNextPage) break;
      after = conn.pageInfo.endCursor ?? null;
    }
    if (found) out.push({loc: base}, ...articles);
  }
  out.push({loc: origin + '/guides/beyblade-x-singapore-bx-53-first-set', lastmod: '2026-12-28'});
  return out;
}

interface SitemapArticlesResult {
  blog: {
    articles: {
      nodes: Array<{handle: string; publishedAt: string}>;
      pageInfo: {hasNextPage: boolean; endCursor?: string | null};
    };
  } | null;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const SITEMAP_ARTICLES_QUERY = `#graphql
  query SitemapArticles(
    $blogHandle: String!
    $first: Int!
    $after: String
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    blog(handle: $blogHandle) {
      articles(first: $first, after: $after, sortKey: ID) {
        nodes {
          handle
          publishedAt
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  }
` as const;
